const express = require('express');
const mongoose = require('mongoose');
const Lectura = require('../models/Lectura');
const Libro = require('../models/Libro');
require('../models/Autor');
require('../models/Genero');
const { exigirSesion, exigirLector } = require('../middleware/sesion');

const router = express.Router();
const estados = ['pendiente', 'en_lectura', 'leido'];
const datosLibro = {
  path: 'libro_id',
  select: 'titulo portadaUrl autor genero',
  populate: [
    { path: 'autor', select: 'nombre_completo' },
    { path: 'genero', select: 'nombre_genero nombre' }
  ]
};

router.use(exigirSesion, exigirLector);

router.get('/', async (req, res) => {
  const { estado, libro_id } = req.query;
  const filtro = { usuario_id: req.usuario._id };

  if (estado !== undefined) {
    if (!estados.includes(estado)) {
      return res.status(400).json({ mensaje: 'Selecciona un estado de lectura válido.' });
    }
    filtro.estado = estado;
  }
  if (libro_id !== undefined) {
    if (!mongoose.isObjectIdOrHexString(libro_id)) {
      return res.status(400).json({ mensaje: 'ID de libro no válido.' });
    }
    filtro.libro_id = libro_id;
  }

  const lecturas = await Lectura.find(filtro).populate(datosLibro).sort({ updatedAt: -1, _id: -1 });
  res.json(lecturas);
});

router.post('/', async (req, res) => {
  const { libro_id, estado = 'pendiente' } = req.body ?? {};
  if (!mongoose.isObjectIdOrHexString(libro_id)) {
    return res.status(400).json({ mensaje: 'ID de libro no válido.' });
  }
  if (!estados.includes(estado)) {
    return res.status(400).json({ mensaje: 'Selecciona un estado de lectura válido.' });
  }
  if (!await Libro.exists({ _id: libro_id })) {
    return res.status(404).json({ mensaje: 'El libro ya no está disponible en el catálogo.' });
  }

  // El propietario siempre se obtiene de la sesión, nunca del formulario.
  const lectura = await Lectura.create({ usuario_id: req.usuario._id, libro_id, estado });
  await lectura.populate(datosLibro);
  res.status(201).json({ mensaje: 'Lectura guardada correctamente.', data: lectura });
});

router.param('id', (req, res, next, id) => {
  if (!mongoose.isObjectIdOrHexString(id)) {
    return res.status(400).json({ mensaje: 'ID de lectura no válido.' });
  }
  next();
});

router.patch('/:id', async (req, res) => {
  const estado = req.body?.estado;
  if (!estados.includes(estado)) {
    return res.status(400).json({ mensaje: 'Selecciona un estado de lectura válido.' });
  }

  const lectura = await Lectura.findOneAndUpdate(
    { _id: req.params.id, usuario_id: req.usuario._id },
    { $set: { estado } },
    { returnDocument: 'after', runValidators: true }
  ).populate(datosLibro);

  if (!lectura) return res.status(404).json({ mensaje: 'Lectura no encontrada.' });
  res.json({ mensaje: 'Estado de lectura actualizado.', data: lectura });
});

router.delete('/:id', async (req, res) => {
  const lectura = await Lectura.findOneAndDelete({ _id: req.params.id, usuario_id: req.usuario._id });
  if (!lectura) return res.status(404).json({ mensaje: 'Lectura no encontrada.' });
  res.sendStatus(204);
});

router.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  if (error.code === 11000) {
    return res.status(409).json({ mensaje: 'Ya guardaste este libro. Puedes cambiar su estado desde Mis lecturas.' });
  }
  console.error('Error al procesar lecturas:', error.name);
  res.status(500).json({ mensaje: 'No se pudo procesar la lectura. Inténtalo de nuevo.' });
});

module.exports = router;
