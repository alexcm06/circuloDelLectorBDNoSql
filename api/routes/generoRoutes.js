const express = require('express');
const mongoose = require('mongoose');
const Genero = require('../models/Genero');
const Libro = require('../models/Libro');
const { exigirSesion, exigirAdmin } = require('../middleware/sesion');
const router = express.Router();

router.get('/', async (req, res) => {
  try {
    const generos = await Genero.find().sort({ nombre_genero: 1, nombre: 1 });
    res.json(generos);
  } catch (error) {
    console.error('Error al obtener géneros:', error);
    res.status(500).json({ mensaje: 'Error al obtener géneros' });
  }
});

function datosGenero(body, { nuevo = false } = {}) {
  const { nombre_genero, descripcion, activo } = body ?? {};
  const datos = {};
  if (nuevo || nombre_genero !== undefined) {
    if (typeof nombre_genero !== 'string' || !nombre_genero.trim()) {
      throw Object.assign(new Error('Escribe el nombre del género.'), { status: 400 });
    }
    datos.nombre_genero = nombre_genero.trim();
  }
  if (descripcion !== undefined) {
    if (typeof descripcion !== 'string') {
      throw Object.assign(new Error('Escribe una descripción válida.'), { status: 400 });
    }
    datos.descripcion = descripcion.trim();
  }
  if (activo !== undefined) {
    if (typeof activo !== 'boolean') {
      throw Object.assign(new Error('Selecciona un estado válido.'), { status: 400 });
    }
    datos.activo = activo;
  }
  if (!Object.keys(datos).length) {
    throw Object.assign(new Error('Envía al menos un dato del género.'), { status: 400 });
  }
  return datos;
}

router.post('/', exigirSesion, exigirAdmin, async (req, res) => {
  const data = await Genero.create(datosGenero(req.body, { nuevo: true }));
  res.status(201).json({ mensaje: 'Género agregado correctamente.', data });
});

router.param('id', (req, res, next, id) => {
  if (!mongoose.isObjectIdOrHexString(id)) return res.status(400).json({ mensaje: 'ID de género no válido.' });
  next();
});

router.put('/:id', exigirSesion, exigirAdmin, async (req, res) => {
  const { id } = req.params;
  const datos = datosGenero(req.body);
  const filtro = { _id: id };
  const cambios = { $set: datos };

  if (datos.nombre_genero) {
    const actual = await Genero.findById(id).select('nombre_genero nombre');
    if (!actual) return res.status(404).json({ mensaje: 'Género no encontrado.' });
    filtro.nombre_genero = actual.nombre_genero ?? null;
    if (actual.nombre_genero && actual.nombre_genero !== datos.nombre_genero && actual.nombre_genero !== actual.nombre) {
      cambios.$addToSet = { nombres_anteriores: actual.nombre_genero };
    }
  }

  const data = await Genero.findOneAndUpdate(filtro, cambios, { returnDocument: 'after', runValidators: true });
  if (!data) {
    if (datos.nombre_genero && await Genero.exists({ _id: id })) {
      return res.status(409).json({ mensaje: 'El género cambió. Vuelve a cargarlo para editar.' });
    }
    return res.status(404).json({ mensaje: 'Género no encontrado.' });
  }
  res.json({ mensaje: 'Género actualizado correctamente.', data });
});

router.delete('/:id', exigirSesion, exigirAdmin, async (req, res) => {
  const { id } = req.params;
  if (await Libro.exists({ genero: id }) && await Genero.exists({ _id: id })) {
    return res.status(409).json({ mensaje: 'Reasigna los libros de este género antes de eliminarlo.' });
  }
  const resultado = await Genero.deleteOne({ _id: id });
  if (!resultado.deletedCount) return res.status(404).json({ mensaje: 'Género no encontrado.' });
  res.json({ mensaje: 'Género eliminado correctamente.' });
});

module.exports = router;
