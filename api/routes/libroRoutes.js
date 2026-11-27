const express = require('express');
const mongoose = require('mongoose');
const Libro = require('../models/Libro');

const router = express.Router();

// Módulos 05, 06 y 07: Catálogo, Buscador y Filtros en una misma ruta
// Ejemplos:
// GET /api/libros
// GET /api/libros?titulo=sombra
// GET /api/libros?genero=<idGenero>&autor=<idAutor>
router.get('/', async (req, res) => {
  try {
    const { titulo, genero, autor } = req.query;
    const filtro = {};

    // Módulo 06: coincidencia parcial sin distinguir mayúsculas/minúsculas
    if (titulo && titulo.trim() !== '') {
      filtro.titulo = { $regex: titulo.trim(), $options: 'i' };
    }

    // Módulo 07: filtros por referencia (ID)
    if (genero && mongoose.Types.ObjectId.isValid(genero)) {
      filtro.genero = genero;
    }

    if (autor && mongoose.Types.ObjectId.isValid(autor)) {
      filtro.autor = autor;
    }

    // Módulo 05: consulta con datos relacionados
    const libros = await Libro.find(filtro)
      .populate('autor', 'nombre nacionalidad')
      .populate('genero', 'nombre')
      .populate('editorial', 'nombre')
      .sort({ titulo: 1 });

    res.json(libros);
  } catch (error) {
    console.error('Error al consultar libros:', error);
    res.status(500).json({ mensaje: 'Error interno al obtener los libros' });
  }
});

// Módulo 08: Detalle de un libro por ID
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ mensaje: 'ID de libro no válido' });
    }

    const libro = await Libro.findById(id)
      .populate('autor', 'nombre nacionalidad')
      .populate('genero', 'nombre')
      .populate('editorial', 'nombre');

    if (!libro) {
      return res.status(404).json({ mensaje: 'Libro no encontrado' });
    }

    res.json(libro);
  } catch (error) {
    console.error('Error al obtener detalle del libro:', error);
    res.status(500).json({ mensaje: 'Error interno al consultar el libro' });
  }
});

module.exports = router;