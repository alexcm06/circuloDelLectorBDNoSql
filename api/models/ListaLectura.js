const mongoose = require('mongoose');

const listaLecturaSchema = new mongoose.Schema({
  usuario_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Usuario', required: true },
  nombre_lista: { type: String, required: true, trim: true, maxlength: 100 },
  descripcion: { type: String, default: '', trim: true, maxlength: 500 },
  es_publica: { type: Boolean, default: false },
  libros: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Libro' }]
}, { collection: 'listas_lecturas', timestamps: true });

listaLecturaSchema.index({ usuario_id: 1 });

module.exports = mongoose.model('ListaLectura', listaLecturaSchema);
