const express = require('express');
const mongoose = require('mongoose');
const Calificacion = require('../models/Calificacion');
const Libro = require('../models/Libro');
const Usuario = require('../models/Usuario');
const { exigirSesion, exigirLector, sesionOpcional } = require('../middleware/sesion');

const router = express.Router();

async function calcularResumenLibro(libroId) {
  const [resumen] = await Calificacion.aggregate([
    { $match: { libro_id: new mongoose.Types.ObjectId(libroId) } },
    {
      $lookup: {
        from: Usuario.collection.name,
        localField: 'usuario_id',
        foreignField: '_id',
        as: 'cuenta'
      }
    },
    { $match: { 'cuenta.rol': { $ne: 'admin' } } },
    {
      $group: {
        _id: '$libro_id',
        promedio: { $avg: '$puntuacion' },
        total: { $sum: 1 }
      }
    }
  ]);

  if (!resumen) {
    return { promedio: 0, total: 0 };
  }

  return {
    promedio: Math.round(resumen.promedio * 10) / 10,
    total: resumen.total
  };
}

async function recalcularPromedioLibro(libroId) {
  const resumen = await calcularResumenLibro(libroId);
  await Libro.updateOne(
    { _id: libroId },
    { $set: { calificacion_promedio: resumen.promedio } }
  );
  return resumen;
}

async function guardarCalificacion(usuario_id, libro_id, puntuacion) {
  const filtro = { usuario_id, libro_id };
  const cambios = { $set: { puntuacion } };
  const opciones = { returnDocument: 'after', runValidators: true };

  try {
    return await Calificacion.findOneAndUpdate(filtro, cambios, { ...opciones, upsert: true });
  } catch (error) {
    // Maneja dos clics casi simultáneos la primera vez que el usuario califica el libro.
    if (error.code !== 11000) throw error;
    return Calificacion.findOneAndUpdate(filtro, cambios, opciones);
  }
}

router.param('libroId', (req, res, next, id) => {
  if (!mongoose.isObjectIdOrHexString(id)) {
    return res.status(400).json({ mensaje: 'ID de libro no válido.' });
  }
  next();
});

// Módulo 14: Consultar promedio del libro y calificación del usuario actual (si hay sesión).
router.get('/:libroId', sesionOpcional, async (req, res) => {
  const { libroId } = req.params;

  const [existeLibro, resumen, propia] = await Promise.all([
    Libro.exists({ _id: libroId }),
    calcularResumenLibro(libroId),
    req.usuario && req.usuario.rol !== 'admin'
      ? Calificacion.findOne({ usuario_id: req.usuario._id, libro_id: libroId }).select('puntuacion')
      : Promise.resolve(null)
  ]);

  if (!existeLibro) {
    return res.status(404).json({ mensaje: 'Libro no encontrado.' });
  }

  res.json({
    libro_id: libroId,
    promedio: resumen.promedio,
    total: resumen.total,
    mi_calificacion: propia?.puntuacion ?? null,
    sesion_activa: Boolean(req.usuario)
  });
});

// Módulo 14: Guardar o actualizar calificación (1 a 5 estrellas) sin duplicarla.
router.put('/:libroId', exigirSesion, exigirLector, async (req, res) => {
  const { libroId } = req.params;
  const puntuacion = req.body?.puntuacion;

  if (typeof puntuacion !== 'number' || !Number.isInteger(puntuacion) || puntuacion < 1 || puntuacion > 5) {
    return res.status(400).json({ mensaje: 'La calificación debe ser un número entero entre 1 y 5.' });
  }

  if (!await Libro.exists({ _id: libroId })) {
    return res.status(404).json({ mensaje: 'El libro ya no está disponible en el catálogo.' });
  }

  const guardada = await guardarCalificacion(req.usuario._id, libroId, puntuacion);
  const resumen = await recalcularPromedioLibro(libroId);

  res.json({
    mensaje: 'Calificación guardada correctamente.',
    data: {
      libro_id: libroId,
      promedio: resumen.promedio,
      total: resumen.total,
      mi_calificacion: guardada.puntuacion
    }
  });
});

router.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  if (error.status === 400 || error.name === 'ValidationError') {
    return res.status(400).json({ mensaje: error.message });
  }
  console.error('Error al procesar calificaciones:', error.name);
  res.status(500).json({ mensaje: 'No se pudo guardar la calificación. Inténtalo de nuevo.' });
});

module.exports = router;
module.exports.recalcularPromedioLibro = recalcularPromedioLibro;
