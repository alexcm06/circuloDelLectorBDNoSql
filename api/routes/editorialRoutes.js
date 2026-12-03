const express = require('express');
const mongoose = require('mongoose');
const Editorial = require('../models/Editorial');
const Libro = require('../models/Libro');
const { exigirSesion, exigirAdmin } = require('../middleware/sesion');

const router = express.Router();

router.get('/', async (req, res) => {
  const editoriales = await Editorial.find().sort({ nombre_editorial: 1 });
  res.json(editoriales);
});

router.get('/:id', async (req, res) => {
  const { id } = req.params;
  if (!mongoose.isObjectIdOrHexString(id)) {
    return res.status(400).json({ mensaje: 'ID de editorial no válido.' });
  }

  const editorial = await Editorial.findById(id);
  if (!editorial) return res.status(404).json({ mensaje: 'Editorial no encontrada.' });
  res.json(editorial);
});

function datosEditorial(body, { nuevo = false } = {}) {
  const { nombre_editorial, pais_origen, sitio_web, anio_fundacion } = body ?? {};
  const datos = nuevo ? { pais_origen: '', sitio_web: '' } : {};
  for (const [campo, valor] of Object.entries({ nombre_editorial, pais_origen, sitio_web })) {
    if (valor === undefined) continue;
    if (typeof valor !== 'string') {
      throw Object.assign(new Error('Revisa los datos de la editorial.'), { status: 400 });
    }
    datos[campo] = valor.trim();
  }

  if ((nuevo || nombre_editorial !== undefined) && !datos.nombre_editorial) {
    throw Object.assign(new Error('Escribe el nombre de la editorial.'), { status: 400 });
  }
  if (datos.sitio_web && (!URL.canParse(datos.sitio_web) || !['http:', 'https:'].includes(new URL(datos.sitio_web).protocol))) {
    throw Object.assign(new Error('El sitio web debe tener un enlace http o https válido.'), { status: 400 });
  }

  if (anio_fundacion !== undefined) {
    if (anio_fundacion !== null && (!Number.isInteger(anio_fundacion) || anio_fundacion < -2147483648 || anio_fundacion > 2147483647)) {
      throw Object.assign(new Error('Escribe un año de fundación válido.'), { status: 400 });
    }
    datos.anio_fundacion = anio_fundacion;
  }
  if (!Object.keys(datos).length) {
    throw Object.assign(new Error('Envía al menos un dato de la editorial.'), { status: 400 });
  }
  return datos;
}

router.post('/', exigirSesion, exigirAdmin, async (req, res) => {
  const data = await Editorial.create(datosEditorial(req.body, { nuevo: true }));
  res.status(201).json({ mensaje: 'Editorial agregada correctamente.', data });
});

async function actualizarEditorial(id, datos) {
  const opciones = { returnDocument: 'after', runValidators: true };
  if (!datos.nombre_editorial) return Editorial.findByIdAndUpdate(id, { $set: datos }, opciones);

  async function actualizarNombre(session) {
    const actual = await Editorial.findById(id, 'nombre_editorial', { session });
    if (!actual) return null;

    const nombreAnterior = actual.nombre_editorial;
    const renombrar = nombreAnterior !== datos.nombre_editorial;
    if (renombrar && await Editorial.exists({ nombre_editorial: datos.nombre_editorial, _id: { $ne: id } }).session(session)) {
      throw Object.assign(new Error('Ya existe una editorial con ese nombre.'), { status: 409 });
    }

    const libros = { editorial: nombreAnterior };
    const renombrarLibros = renombrar && nombreAnterior && await Libro.exists(libros).session(session) &&
      !await Editorial.exists({ nombre_editorial: nombreAnterior, _id: { $ne: id } }).session(session);
    if (renombrarLibros && !session) {
      throw Object.assign(new Error('Para renombrar una editorial con libros asociados, la base debe admitir transacciones.'), { status: 409 });
    }

    const data = await Editorial.findOneAndUpdate(
      { _id: id, nombre_editorial: nombreAnterior }, { $set: datos }, { ...opciones, session }
    );
    if (!data) throw Object.assign(new Error('La editorial cambió. Vuelve a cargarla para editar.'), { status: 409 });
    if (renombrarLibros) await Libro.updateMany(libros, { $set: { editorial: datos.nombre_editorial } }, { session });
    return data;
  }

  try {
    return await mongoose.connection.transaction(actualizarNombre);
  } catch (error) {
    if (error.code !== 20 && !/Transaction numbers are only allowed|does not support transactions/i.test(error.message)) throw error;
    return actualizarNombre(null);
  }
}

router.put('/:id', exigirSesion, exigirAdmin, async (req, res) => {
  const { id } = req.params;
  if (!mongoose.isObjectIdOrHexString(id)) {
    return res.status(400).json({ mensaje: 'ID de editorial no válido.' });
  }

  const data = await actualizarEditorial(id, datosEditorial(req.body));
  if (!data) return res.status(404).json({ mensaje: 'Editorial no encontrada.' });
  res.json({ mensaje: 'Editorial actualizada correctamente.', data });
});

router.delete('/:id', exigirSesion, exigirAdmin, async (req, res) => {
  const { id } = req.params;
  if (!mongoose.isObjectIdOrHexString(id)) {
    return res.status(400).json({ mensaje: 'ID de editorial no válido.' });
  }

  const resultado = await Editorial.deleteOne({ _id: id });
  if (!resultado.deletedCount) return res.status(404).json({ mensaje: 'Editorial no encontrada.' });
  res.json({ mensaje: 'Editorial eliminada correctamente.' });
});

router.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  if (req.method !== 'GET' && req.method !== 'HEAD') return next(error);
  console.error('Error al consultar editoriales:', error.name);
  res.status(500).json({ mensaje: 'No se pudieron consultar las editoriales.' });
});

module.exports = router;
