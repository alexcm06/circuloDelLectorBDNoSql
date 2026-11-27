const express = require('express');
const Genero = require('../models/Genero');
const router = express.Router();

router.get('/', async (req, res) => {
  try {
    const generos = await Genero.find().sort({ nombre_genero: 1, nombre: 1 });
    res.json(generos);
  } catch (error) {
    console.error('Error al obtener géneros:', error);
    res.status(500).json({ mensaje: 'Error al obtener géneros' });
  }
});

module.exports = router;