const mongoose = require('mongoose');

const libroSchema = new mongoose.Schema(
  {
    titulo: {
      type: String,
      required: [true, 'El título es obligatorio'],
      trim: true
    },
    sinopsis: {
      type: String,
      default: ''
    },
    portadaUrl: {
      type: String,
      default: ''
    },
    precio: {
      type: Number,
      default: null
    },
    autor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Autor',
      required: true
    },
    genero: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Genero',
      required: true
    },
    editorial: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Editorial',
      required: true
    }
  },
  { collection: 'libros', timestamps: true }
);

module.exports = mongoose.model('Libro', libroSchema);