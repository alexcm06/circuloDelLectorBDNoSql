
const mongoose = require('mongoose');

const autorSchema = new mongoose.Schema(
  {
    nombre_completo: {
      type: String,
      required: [true, 'El nombre del autor es obligatorio'],
      trim: true
    },
    nacionalidad: {
      type: String,
      trim: true
    },
    fecha_nacimiento: {
      type: Date
    },
    biografia: {
      type: String,
      default: ''
    },
    fotografia: {
      type: String,
      default: ''
    }
  },
  {
    collection: 'autores',
    timestamps: true
  }
);

module.exports = mongoose.model('Autor', autorSchema);
