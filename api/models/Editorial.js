
const mongoose = require('mongoose');

const editorialSchema = new mongoose.Schema(
  {
    nombre_editorial: {
      type: String,
      required: [true, 'El nombre de la editorial es obligatorio'],
      trim: true
    },
    pais_origen: {
      type: String,
      trim: true
    },
    sitio_web: {
      type: String,
      default: ''
    },
    anio_fundacion: {
      type: Number
    }
  },
  {
    collection: 'editoriales',
    timestamps: true
  }
);

module.exports = mongoose.model('Editorial', editorialSchema);
