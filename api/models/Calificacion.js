const mongoose = require('mongoose');

const calificacionSchema = new mongoose.Schema(
  {
    usuario_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Usuario',
      required: true
    },
    libro_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Libro',
      required: true
    },
    puntuacion: {
      type: Number,
      required: [true, 'Selecciona una calificación entre 1 y 5 estrellas.'],
      min: [1, 'La calificación mínima es 1 estrella.'],
      max: [5, 'La calificación máxima es 5 estrellas.'],
      validate: {
        validator: Number.isInteger,
        message: 'La calificación debe ser un número entero entre 1 y 5.'
      }
    }
  },
  {
    collection: 'calificaciones',
    timestamps: true
  }
);

// Garantiza una única calificación por usuario y libro sin duplicados.
calificacionSchema.index({ usuario_id: 1, libro_id: 1 }, { unique: true });
// Acelera el cálculo del promedio de calificaciones de un libro.
calificacionSchema.index({ libro_id: 1 });

module.exports = mongoose.model('Calificacion', calificacionSchema);
