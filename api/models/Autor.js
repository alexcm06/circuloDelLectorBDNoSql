const mongoose = require('mongoose');

const autorSchema = new mongoose.Schema(
  {
    nombre: {
      type: String,
      required: [true, 'El nombre del autor es obligatorio'],
      trim: true
    },
    nacionalidad: {
      type: String,
      trim: true
    }
  },
  { collection: 'autores', timestamps: true }
);

module.exports = mongoose.model('Autor', autorSchema);