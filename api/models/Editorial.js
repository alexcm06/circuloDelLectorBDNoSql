const mongoose = require('mongoose');

const editorialSchema = new mongoose.Schema(
  {
    nombre: {
      type: String,
      required: [true, 'El nombre de la editorial es obligatorio'],
      trim: true
    }
  },
  { collection: 'editoriales', timestamps: true }
);

module.exports = mongoose.model('Editorial', editorialSchema);