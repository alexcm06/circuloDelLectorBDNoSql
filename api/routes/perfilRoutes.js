const express = require('express');
const mongoose = require('mongoose');
const Perfil = require('../models/Perfil');
const Genero = require('../models/Genero');
const { exigirSesion, exigirAdmin, exigirLector } = require('../middleware/sesion');

const router = express.Router();

router.use(exigirSesion);
router.use('/me', exigirLector);

router.get('/me', async (req, res) => {
  const perfil = await Perfil.findOne({ usuario_id: req.usuario._id });
  res.json(perfil ?? { biografia: '', pais: '', foto_url: '', generos_favoritos: [] });
});

async function guardarMiPerfil(usuario_id, datos) {
  const filtro = { usuario_id };
  const cambios = { $set: datos };
  const opciones = { returnDocument: 'after', runValidators: true };

  try {
    return await Perfil.findOneAndUpdate(filtro, cambios, { ...opciones, upsert: true });
  } catch (error) {
    // Los dos formularios del perfil pueden guardar al mismo tiempo por primera vez.
    if (error.code !== 11000) throw error;
    return Perfil.findOneAndUpdate(filtro, cambios, opciones);
  }
}

router.put('/me', async (req, res) => {
  const { biografia = '', pais = '', foto_url = '' } = req.body ?? {};
  if (typeof biografia !== 'string' || biografia.length > 500 ||
      typeof pais !== 'string' || pais.length > 80 ||
      typeof foto_url !== 'string' || foto_url.length > 2048) {
    return res.status(400).json({ mensaje: 'Revisa los datos y su longitud antes de guardar.' });
  }

  const foto = foto_url.trim();
  if (foto && (!URL.canParse(foto) || !['http:', 'https:'].includes(new URL(foto).protocol))) {
    return res.status(400).json({ mensaje: 'La foto debe tener un enlace http o https válido.' });
  }

  const data = await guardarMiPerfil(req.usuario._id, { biografia, pais, foto_url: foto });
  res.json({ mensaje: 'Perfil actualizado correctamente.', data });
});

router.put('/me/preferencias', async (req, res) => {
  const favoritos = req.body?.generos_favoritos;
  if (!Array.isArray(favoritos) || favoritos.some(valor => typeof valor !== 'string' || !valor.trim())) {
    return res.status(400).json({ mensaje: 'Selecciona los géneros desde la lista.' });
  }

  const generos_favoritos = [...new Set(favoritos.map(valor => valor.trim()))];
  if (generos_favoritos.length) {
    const perfil = await Perfil.findOne({ usuario_id: req.usuario._id });
    const guardados = new Set(perfil?.generos_favoritos);
    const nuevos = generos_favoritos.filter(valor => !guardados.has(valor));
    if (nuevos.length && (!nuevos.every(id => mongoose.isObjectIdOrHexString(id)) ||
        await Genero.countDocuments({ _id: { $in: nuevos }, activo: { $ne: false } }) !== nuevos.length)) {
      return res.status(400).json({ mensaje: 'Alguno de los géneros seleccionados ya no está disponible.' });
    }
  }

  const data = await guardarMiPerfil(req.usuario._id, { generos_favoritos });
  res.json({ mensaje: 'Géneros favoritos guardados.', data });
});

router.use(exigirAdmin);

// Get: obtener todos los perfiles
router.get('/', async (req, res) => {
  try {
    const perfiles = await Perfil.find();
    res.json(perfiles);
  } catch (error) {
    res.status(500).json({ mensaje: error.message });
  }
});

// Get: buscar un perfil por _id
router.get('/:id', async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ mensaje: 'Id inválido' });
    }

    const perfil = await Perfil.findById(req.params.id);

    if (!perfil) {
      return res.status(404).json({ mensaje: 'Perfil no encontrado' });
    }

    res.json(perfil);
  } catch (error) {
    res.status(500).json({ mensaje: error.message });
  }
});

// Post: crear un perfil
router.post('/', async (req, res) => {
  try {
    const perfil = new Perfil(req.body);
    const guardado = await perfil.save();

    res.status(201).json({
      mensaje: 'Perfil creado correctamente',
      data: guardado
    });
  } catch (error) {
    res.status(400).json({ mensaje: error.message });
  }
});

// Put: actualizar un perfil
router.put('/:id', async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ mensaje: 'Id inválido' });
    }

    const perfil = await Perfil.findByIdAndUpdate(
      req.params.id,
      req.body,
      { returnDocument: 'after', runValidators: true }
    );

    if (!perfil) {
      return res.status(404).json({ mensaje: 'Perfil no encontrado' });
    }

    res.status(200).json({
      mensaje: 'Perfil actualizado correctamente',
      data: perfil
    });
  } catch (error) {
    res.status(400).json({ mensaje: error.message });
  }
});

// Delete: eliminar un perfil
router.delete('/:id', async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ mensaje: 'Id inválido' });
    }

    const perfil = await Perfil.findByIdAndDelete(req.params.id);

    if (!perfil) {
      return res.status(404).json({ mensaje: 'Perfil no encontrado' });
    }

    res.status(200).json({
      mensaje: 'Perfil eliminado correctamente',
      data: perfil
    });
  } catch (error) {
    res.status(500).json({ mensaje: error.message });
  }
});

module.exports = router;
