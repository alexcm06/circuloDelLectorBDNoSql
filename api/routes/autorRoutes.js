
const express = require('express');
const mongoose = require('mongoose');
const Autor = require('../models/Autor');
const Libro = require('../models/Libro');
const { exigirSesion, exigirAdmin } = require('../middleware/sesion');

const router = express.Router();

router.get('/', async (req, res) => {
  try {
    const autores = await Autor.find()
      .sort({ nombre_completo: 1 });

    res.json(autores);

  } catch (error) {
    console.error('Error al obtener autores:', error);

    res.status(500).json({
      mensaje: 'Error al obtener autores'
    });
  }
});

function datosAutor(body, { nuevo = false } = {}) {
  const { nombre_completo, nacionalidad, biografia, fotografia, fecha_nacimiento } = body ?? {};
  const datos = nuevo ? { nacionalidad: '', biografia: '', fotografia: '' } : {};
  for (const [campo, valor] of Object.entries({ nombre_completo, nacionalidad, biografia, fotografia })) {
    if (valor === undefined) continue;
    if (typeof valor !== 'string') {
      throw Object.assign(new Error('Revisa los datos del autor.'), { status: 400 });
    }
    datos[campo] = valor.trim();
  }

  if ((nuevo || nombre_completo !== undefined) && !datos.nombre_completo) {
    throw Object.assign(new Error('Escribe el nombre del autor.'), { status: 400 });
  }
  if (datos.fotografia && (!URL.canParse(datos.fotografia) || !['http:', 'https:'].includes(new URL(datos.fotografia).protocol))) {
    throw Object.assign(new Error('La fotografía debe tener un enlace http o https válido.'), { status: 400 });
  }

  if (fecha_nacimiento !== undefined) {
    if (fecha_nacimiento === '' || fecha_nacimiento === null) {
      if (!nuevo) datos.fecha_nacimiento = null;
    } else {
      const nacimiento = typeof fecha_nacimiento === 'string' ? new Date(fecha_nacimiento) : null;
      if (!nacimiento || !Number.isFinite(nacimiento.getTime()) || nacimiento.toISOString().slice(0, 10) !== fecha_nacimiento) {
        throw Object.assign(new Error('Escribe una fecha de nacimiento válida.'), { status: 400 });
      }
      datos.fecha_nacimiento = nacimiento;
    }
  }
  if (!Object.keys(datos).length) {
    throw Object.assign(new Error('Envía al menos un dato del autor.'), { status: 400 });
  }
  return datos;
}

router.post('/', exigirSesion, exigirAdmin, async (req, res) => {
  const data = await Autor.create(datosAutor(req.body, { nuevo: true }));
  res.status(201).json({ mensaje: 'Autor agregado correctamente.', data });
});

router.put('/:id', exigirSesion, exigirAdmin, async (req, res) => {
  const { id } = req.params;
  if (!mongoose.isObjectIdOrHexString(id)) {
    return res.status(400).json({ mensaje: 'ID de autor no válido.' });
  }

  const datos = datosAutor(req.body);
  const data = await Autor.findByIdAndUpdate(id, { $set: datos }, { returnDocument: 'after', runValidators: true });
  if (!data) return res.status(404).json({ mensaje: 'Autor no encontrado.' });
  res.json({ mensaje: 'Autor actualizado correctamente.', data });
});

router.delete('/:id', exigirSesion, exigirAdmin, async (req, res) => {
  const { id } = req.params;
  if (!mongoose.isObjectIdOrHexString(id)) {
    return res.status(400).json({ mensaje: 'ID de autor no válido.' });
  }

  if (await Libro.exists({ autor: id }) && await Autor.exists({ _id: id })) {
    return res.status(409).json({ mensaje: 'Reasigna los libros de este autor antes de eliminarlo.' });
  }
  const resultado = await Autor.deleteOne({ _id: id });
  if (!resultado.deletedCount) return res.status(404).json({ mensaje: 'Autor no encontrado.' });
  res.json({ mensaje: 'Autor eliminado correctamente.' });
});

module.exports = router;
