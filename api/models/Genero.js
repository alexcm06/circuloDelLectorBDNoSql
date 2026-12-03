const mongoose = require('mongoose');

const generoSchema = new mongoose.Schema(
  {
    nombre_genero: {
      type: String,
      required: [true, 'El nombre del género es obligatorio'],
      trim: true
    },
    nombre: {
      type: String,
      trim: true
    },
    nombres_anteriores: {
      type: [String],
      default: undefined
    },
    descripcion: {
      type: String,
      default: ''
    },
    activo: {
      type: Boolean,
      default: true
    }
  },
  { collection: 'generos', timestamps: true }
);

module.exports = mongoose.model('Genero', generoSchema);
