
const express = require('express');
const Autor = require('../models/Autor');

const router = express.Router();

router.get('/', async (req, res) => {
  try {
    const autores = await Autor.find()
      .sort({ nombre_completo: 1 });

    res.json(autores);

  } catch (error) {
    console.error('Error al obtener autores:', error);

    res.status(500).json({
      mensaje: 'Error al obtener autores'
    });
  }
});

module.exports = router;
