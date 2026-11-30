const mongoose = require('mongoose');

const usuarioSchema = new mongoose.Schema(
  {
    nombre_usuario: { type: String, required: true, unique: true, trim: true },
    correo: { type: String, required: true, unique: true, lowercase: true, trim: true },
    contrasena_hash: { type: String, required: true, select: false },
    rol: { type: String, required: true, default: 'lector' },
    fecha_registro: { type: Date, required: true, default: Date.now },
    estado: { type: String, required: true, default: 'activo' }
  }
);

module.exports = mongoose.model('Usuario', usuarioSchema);
