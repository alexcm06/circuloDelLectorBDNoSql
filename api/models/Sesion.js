const mongoose = require('mongoose');

const sesionSchema = new mongoose.Schema({
  _id: String,
  usuario_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Usuario', required: true },
  expira: { type: Date, required: true, expires: 0 }
}, { collection: 'sesiones', versionKey: false });

module.exports = mongoose.model('Sesion', sesionSchema);
