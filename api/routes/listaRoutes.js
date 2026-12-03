const express = require('express');
const mongoose = require('mongoose');
const ListaLectura = require('../models/ListaLectura');
const Libro = require('../models/Libro');
require('../models/Autor');
require('../models/Genero');
const { exigirSesion, exigirLector } = require('../middleware/sesion');

const router = express.Router();
const datosLibros = {
  path: 'libros', select: 'titulo portadaUrl autor genero',
  populate: [
    { path: 'autor', select: 'nombre_completo' },
    { path: 'genero', select: 'nombre_genero nombre' }
  ]
};

function datosLista(body) {
  const { nombre_lista, descripcion = '' } = body ?? {};
  if (typeof nombre_lista !== 'string' || !nombre_lista.trim() || nombre_lista.trim().length > 100 ||
      typeof descripcion !== 'string' || descripcion.trim().length > 500) {
    throw Object.assign(new Error('Escribe un nombre de hasta 100 caracteres y una descripción de hasta 500.'), { status: 400 });
  }
  return { nombre_lista: nombre_lista.trim(), descripcion: descripcion.trim() };
}

function propia(req) {
  return { _id: req.params.id, usuario_id: req.usuario._id };
}

router.use(exigirSesion, exigirLector);

router.param('id', (req, res, next, id) => {
  if (!mongoose.isObjectIdOrHexString(id)) return res.status(400).json({ mensaje: 'ID de lista no válido.' });
  next();
});
router.param('libroId', (req, res, next, id) => {
  if (!mongoose.isObjectIdOrHexString(id)) return res.status(400).json({ mensaje: 'ID de libro no válido.' });
  next();
});

router.get('/', async (req, res) => {
  res.json(await ListaLectura.find({ usuario_id: req.usuario._id }).sort({ updatedAt: -1, _id: -1 }));
});

router.post('/', async (req, res) => {
  const lista = await ListaLectura.create({ ...datosLista(req.body), usuario_id: req.usuario._id });
  res.status(201).json({ mensaje: 'Lista creada correctamente.', data: lista });
});

router.get('/:id', async (req, res) => {
  const lista = await ListaLectura.findOne(propia(req)).populate(datosLibros);
  if (!lista) return res.status(404).json({ mensaje: 'Lista no encontrada.' });
  res.json(lista);
});

router.put('/:id', async (req, res) => {
  const lista = await ListaLectura.findOneAndUpdate(propia(req), { $set: datosLista(req.body) }, {
    returnDocument: 'after', runValidators: true
  }).populate(datosLibros);
  if (!lista) return res.status(404).json({ mensaje: 'Lista no encontrada.' });
  res.json({ mensaje: 'Lista actualizada correctamente.', data: lista });
});

router.delete('/:id', async (req, res) => {
  const lista = await ListaLectura.findOneAndDelete(propia(req));
  if (!lista) return res.status(404).json({ mensaje: 'Lista no encontrada.' });
  res.sendStatus(204);
});

router.post('/:id/libros', async (req, res) => {
  const libro_id = req.body?.libro_id;
  if (!mongoose.isObjectIdOrHexString(libro_id)) return res.status(400).json({ mensaje: 'ID de libro no válido.' });
  if (!await ListaLectura.exists(propia(req))) return res.status(404).json({ mensaje: 'Lista no encontrada.' });
  if (!await Libro.exists({ _id: libro_id })) return res.status(404).json({ mensaje: 'El libro ya no está en el catálogo.' });

  // MongoDB agrega el libro una sola vez, incluso con solicitudes simultáneas.
  const lista = await ListaLectura.findOneAndUpdate(propia(req), { $addToSet: { libros: libro_id } }, {
    returnDocument: 'after', runValidators: true
  }).populate(datosLibros);
  if (!lista) return res.status(404).json({ mensaje: 'Lista no encontrada.' });
  res.json({ mensaje: 'Libro agregado a la lista. Si ya estaba guardado, se conserva una sola vez.', data: lista });
});

router.delete('/:id/libros/:libroId', async (req, res) => {
  const lista = await ListaLectura.findOneAndUpdate(propia(req), { $pull: { libros: req.params.libroId } }, {
    returnDocument: 'after', runValidators: true
  }).populate(datosLibros);
  if (!lista) return res.status(404).json({ mensaje: 'Lista no encontrada.' });
  res.json({ mensaje: 'Libro eliminado de esta lista.', data: lista });
});

router.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  if (error.status === 400 || error.name === 'ValidationError') {
    return res.status(400).json({ mensaje: error.message });
  }
  console.error('Error al procesar listas:', error.name);
  res.status(500).json({ mensaje: 'No se pudo procesar la lista. Inténtalo de nuevo.' });
});

module.exports = router;
