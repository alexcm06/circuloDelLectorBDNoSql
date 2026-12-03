const express = require('express');
const mongoose = require('mongoose');
const Resena = require('../models/Resena');
const Libro = require('../models/Libro');
require('../models/Usuario');
const { exigirSesion, exigirLector, sesionOpcional } = require('../middleware/sesion');

const router = express.Router();

function validarTexto(valor) {
  if (typeof valor !== 'string') {
    throw Object.assign(new Error('Escribe el texto de tu reseña.'), { status: 400 });
  }
  const texto = valor.trim();
  if (!texto) {
    throw Object.assign(new Error('La reseña no puede estar vacía.'), { status: 400 });
  }
  if (texto.length > 2000) {
    throw Object.assign(new Error('La reseña no puede superar los 2000 caracteres.'), { status: 400 });
  }
  return texto;
}

function formatearResena(resena, usuarioActualId) {
  const autorObj = resena.usuario_id;
  const autorId = autorObj?._id ?? autorObj;
  const nombreAutor = autorObj?.nombre_usuario || 'Lector';
  const creada = resena.createdAt ? new Date(resena.createdAt).getTime() : 0;
  const actualizada = resena.updatedAt ? new Date(resena.updatedAt).getTime() : 0;

  return {
    _id: resena._id,
    libro_id: resena.libro_id,
    texto: resena.texto,
    autor: nombreAutor,
    es_propia: Boolean(usuarioActualId && autorId && autorId.equals(usuarioActualId)),
    createdAt: resena.createdAt,
    updatedAt: resena.updatedAt,
    editada: Boolean(creada && actualizada && (actualizada - creada) > 1000)
  };
}

// Módulo 15: Consultar opiniones de lectores por ID de libro.
router.get('/', sesionOpcional, async (req, res) => {
  const { libro_id } = req.query;
  if (!mongoose.isObjectIdOrHexString(libro_id)) {
    return res.status(400).json({ mensaje: 'ID de libro no válido.' });
  }

  const esAdmin = req.usuario?.rol === 'admin';
  const filtro = { libro_id };
  if (esAdmin) filtro.usuario_id = { $ne: req.usuario._id };

  const resenas = await Resena.find(filtro)
    .populate('usuario_id', 'nombre_usuario')
    .sort({ createdAt: -1, _id: -1 });

  const usuarioAutor = esAdmin ? undefined : req.usuario?._id;
  res.json(resenas.map((item) => formatearResena(item, usuarioAutor)));
});

// Módulo 13: Crear reseña propia.
router.post('/', exigirSesion, exigirLector, async (req, res) => {
  const { libro_id } = req.body ?? {};
  if (!mongoose.isObjectIdOrHexString(libro_id)) {
    return res.status(400).json({ mensaje: 'ID de libro no válido.' });
  }
  const texto = validarTexto(req.body?.texto);

  if (!await Libro.exists({ _id: libro_id })) {
    return res.status(404).json({ mensaje: 'El libro ya no está disponible en el catálogo.' });
  }

  // El autor siempre se toma de la sesión verificada, nunca del cuerpo de la petición.
  const resena = await Resena.create({
    usuario_id: req.usuario._id,
    libro_id,
    texto
  });

  res.status(201).json({
    mensaje: 'Reseña publicada correctamente.',
    data: {
      _id: resena._id,
      libro_id: resena.libro_id,
      texto: resena.texto,
      autor: req.usuario.nombre_usuario,
      es_propia: true,
      createdAt: resena.createdAt,
      updatedAt: resena.updatedAt,
      editada: false
    }
  });
});

router.param('id', (req, res, next, id) => {
  if (!mongoose.isObjectIdOrHexString(id)) {
    return res.status(400).json({ mensaje: 'ID de reseña no válido.' });
  }
  next();
});

// Módulo 13: Editar reseña propia validando propiedad.
router.put('/:id', exigirSesion, exigirLector, async (req, res) => {
  const texto = validarTexto(req.body?.texto);

  const resena = await Resena.findOneAndUpdate(
    { _id: req.params.id, usuario_id: req.usuario._id },
    { $set: { texto } },
    { returnDocument: 'after', runValidators: true }
  ).populate('usuario_id', 'nombre_usuario');

  if (!resena) {
    const existe = await Resena.exists({ _id: req.params.id });
    if (existe) {
      return res.status(403).json({ mensaje: 'Solo puedes editar tus propias reseñas.' });
    }
    return res.status(404).json({ mensaje: 'Reseña no encontrada.' });
  }

  res.json({
    mensaje: 'Reseña actualizada correctamente.',
    data: formatearResena(resena, req.usuario._id)
  });
});

// Módulo 13: Eliminar reseña propia validando propiedad.
router.delete('/:id', exigirSesion, exigirLector, async (req, res) => {
  const resena = await Resena.findOneAndDelete({
    _id: req.params.id,
    usuario_id: req.usuario._id
  });

  if (!resena) {
    const existe = await Resena.exists({ _id: req.params.id });
    if (existe) {
      return res.status(403).json({ mensaje: 'Solo puedes eliminar tus propias reseñas.' });
    }
    return res.status(404).json({ mensaje: 'Reseña no encontrada.' });
  }

  res.sendStatus(204);
});

router.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  if (error.status === 400 || error.name === 'ValidationError') {
    return res.status(400).json({ mensaje: error.message });
  }
  console.error('Error al procesar reseñas:', error.name);
  res.status(500).json({ mensaje: 'No se pudo procesar la reseña. Inténtalo de nuevo.' });
});

module.exports = router;
