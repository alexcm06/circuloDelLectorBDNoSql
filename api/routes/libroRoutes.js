
const express = require('express');
const mongoose = require('mongoose');

const Libro = require('../models/Libro');
require('../models/Autor');
require('../models/Genero');
require('../models/Editorial');

const router = express.Router();

// Módulos 05, 06 y 07:
// Catálogo, buscador y filtros

router.get('/', async (req, res) => {
  try {
    const { titulo, genero, autor } = req.query;
    const filtro = {};

    // Buscador por título
    if (titulo !== undefined && typeof titulo !== 'string') {
      return res.status(400).json({
        mensaje: 'El título debe ser un texto'
      });
    }

    if (titulo && titulo.trim() !== '') {
      const texto = titulo.trim()
        .replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

      filtro.titulo = {
        $regex: texto,
        $options: 'i'
      };
    }

    // Filtro por género
    if (genero !== undefined && genero !== '') {
      if (!mongoose.isObjectIdOrHexString(genero)) {
        return res.status(400).json({
          mensaje: 'ID de género no válido'
        });
      }

      filtro.genero = genero;
    }

    // Filtro por autor
    if (autor !== undefined && autor !== '') {
      if (!mongoose.isObjectIdOrHexString(autor)) {
        return res.status(400).json({
          mensaje: 'ID de autor no válido'
        });
      }

      filtro.autor = autor;
    }

    // Consultar catálogo
    const libros = await Libro.find(filtro)
      .populate('autor', 'nombre_completo nacionalidad')
      .populate('genero', 'nombre_genero descripcion')
      .populate('editorialInfo')
      .sort({ titulo: 1 });

    res.json(libros);

  } catch (error) {
    console.error('Error al consultar libros:', error);

    res.status(500).json({
      mensaje: 'Error interno al obtener los libros'
    });
  }
});

// Módulo 08: Detalle del libro

router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.isObjectIdOrHexString(id)) {
      return res.status(400).json({
        mensaje: 'ID de libro no válido'
      });
    }

    const libro = await Libro.findById(id)
      .populate('autor', 'nombre_completo nacionalidad biografia')
      .populate('genero', 'nombre_genero descripcion')
      .populate('editorialInfo');

    if (!libro) {
      return res.status(404).json({
        mensaje: 'Libro no encontrado'
      });
    }

    res.json(libro);

  } catch (error) {
    console.error('Error al obtener detalle del libro:', error);

    res.status(500).json({
      mensaje: 'Error interno al consultar el libro'
    });
  }
});

module.exports = router;
