const mongoose = require('mongoose');

const lecturaSchema = new mongoose.Schema({
  usuario_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Usuario', required: true },
  libro_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Libro', required: true },
  estado: { type: String, enum: ['pendiente', 'en_lectura', 'leido'], default: 'pendiente', required: true }
}, { collection: 'lecturas', timestamps: true });

// Un libro solo puede estar en un estado por usuario.
lecturaSchema.index({ usuario_id: 1, libro_id: 1 }, { unique: true });

module.exports = mongoose.model('Lectura', lecturaSchema);
