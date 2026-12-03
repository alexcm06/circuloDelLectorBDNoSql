
const express = require('express');
const mongoose = require('mongoose');

const Libro = require('../models/Libro');
const Autor = require('../models/Autor');
const Genero = require('../models/Genero');
require('../models/Editorial');
const { exigirSesion, exigirAdmin } = require('../middleware/sesion');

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

function datosInvalidos(mensaje) {
  return Object.assign(new Error(mensaje), { status: 400 });
}

async function datosLibro(body, { nuevo = false } = {}) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw datosInvalidos('Envía los datos del libro.');
  }

  const datos = {};
  for (const campo of ['titulo', 'isbn', 'sinopsis', 'portadaUrl', 'editorial']) {
    if (!Object.hasOwn(body, campo)) continue;
    if (typeof body[campo] !== 'string') throw datosInvalidos(`Revisa el campo ${campo}.`);
    datos[campo] = body[campo].trim();
  }

  if ((nuevo || Object.hasOwn(datos, 'titulo')) && !datos.titulo) {
    throw datosInvalidos('El título es obligatorio.');
  }
  if (datos.portadaUrl && (!URL.canParse(datos.portadaUrl) ||
      !['http:', 'https:'].includes(new URL(datos.portadaUrl).protocol))) {
    throw datosInvalidos('La portada debe tener un enlace http o https válido.');
  }

  for (const campo of ['anio_publicacion', 'precio', 'stock']) {
    if (!Object.hasOwn(body, campo)) continue;
    const valor = body[campo];
    if (valor === null && campo !== 'stock') {
      datos[campo] = null;
      continue;
    }
    if (!Number.isFinite(valor) || (campo !== 'precio' && !Number.isSafeInteger(valor)) ||
        (campo !== 'anio_publicacion' && valor < 0)) {
      throw datosInvalidos('Revisa el año de publicación, el precio y las unidades en stock.');
    }
    datos[campo] = valor;
  }

  for (const [campo, Modelo, mensaje] of [
    ['autor', Autor, 'Selecciona un autor válido.'],
    ['genero', Genero, 'Selecciona un género válido.']
  ]) {
    if (!nuevo && !Object.hasOwn(body, campo)) continue;
    const id = body[campo];
    if (!mongoose.isObjectIdOrHexString(id) || !await Modelo.exists({ _id: id })) {
      throw datosInvalidos(mensaje);
    }
    datos[campo] = id;
  }

  if (!Object.keys(datos).length) throw datosInvalidos('Envía al menos un campo para actualizar.');
  return datos;
}

router.post('/', exigirSesion, exigirAdmin, async (req, res) => {
  const datos = await datosLibro(req.body, { nuevo: true });
  const data = await Libro.create(datos);
  res.status(201).json({ mensaje: 'Libro agregado correctamente.', data });
});

router.patch('/:id', exigirSesion, exigirAdmin, async (req, res) => {
  if (!mongoose.isObjectIdOrHexString(req.params.id)) {
    return res.status(400).json({ mensaje: 'ID de libro no válido' });
  }

  const datos = await datosLibro(req.body);
  const data = await Libro.findByIdAndUpdate(req.params.id, { $set: datos }, {
    runValidators: true,
    returnDocument: 'after'
  });
  if (!data) return res.status(404).json({ mensaje: 'Libro no encontrado' });
  res.json({ mensaje: 'Libro actualizado correctamente.', data });
});

router.delete('/:id', exigirSesion, exigirAdmin, async (req, res) => {
  const { id } = req.params;
  if (!mongoose.isObjectIdOrHexString(id)) {
    return res.status(400).json({ mensaje: 'ID de libro no válido.' });
  }

  const resultado = await Libro.deleteOne({ _id: id });
  if (!resultado.deletedCount) return res.status(404).json({ mensaje: 'Libro no encontrado.' });
  res.json({ mensaje: 'Libro eliminado del catálogo.' });
});

module.exports = router;
