
const mongoose = require('mongoose');

const libroSchema = new mongoose.Schema(
  {
    titulo: {
      type: String,
      required: [true, 'El título es obligatorio'],
      trim: true
    },
    isbn: {
      type: String,
      trim: true
    },
    sinopsis: {
      type: String,
      default: ''
    },
    anio_publicacion: {
      type: Number
    },
    portadaUrl: {
      type: String,
      default: ''
    },
    precio: {
      type: Number,
      default: null
    },
    stock: {
      type: Number,
      default: 0
    },
    calificacion_promedio: {
      type: Number,
      default: 0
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
      type: String,
      trim: true
    }
  },
  {
    collection: 'libros',
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
  }
);

// Relacionar la editorial mediante su nombre
libroSchema.virtual('editorialInfo', {
  ref: 'Editorial',
  localField: 'editorial',
  foreignField: 'nombre_editorial',
  justOne: true
});

module.exports = mongoose.model('Libro', libroSchema);
