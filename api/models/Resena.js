const mongoose = require('mongoose');

const resenaSchema = new mongoose.Schema(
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
    texto: {
      type: String,
      required: [true, 'Escribe el texto de tu reseña.'],
      trim: true,
      minlength: [1, 'La reseña no puede estar vacía.'],
      maxlength: [2000, 'La reseña no puede superar los 2000 caracteres.']
    }
  },
  {
    collection: 'resenas',
    timestamps: true
  }
);

// Acelera la consulta de opiniones de un libro ordenadas por fecha reciente.
resenaSchema.index({ libro_id: 1, createdAt: -1 });
// Acelera búsquedas y limpieza de reseñas de un usuario específico.
resenaSchema.index({ usuario_id: 1, libro_id: 1 });

module.exports = mongoose.model('Resena', resenaSchema);
