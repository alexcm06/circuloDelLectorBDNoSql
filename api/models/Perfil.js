const mongoose = require('mongoose');

const perfilSchema = new mongoose.Schema(
  {
    usuario_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Usuario' },
    biografia: { type: String, default: '', maxlength: 500 },
    foto_url: { type: String, trim: true },
    pais: { type: String, trim: true },
    generos_favoritos: [{ type: String, trim: true }],
    autores_favoritos: [{ type: String, trim: true }]
  },
  { collection: 'perfiles' }
);

perfilSchema.index({ usuario_id: 1 }, {
  unique: true,
  partialFilterExpression: { usuario_id: { $type: 'objectId' } }
});

module.exports = mongoose.model('Perfil', perfilSchema);
