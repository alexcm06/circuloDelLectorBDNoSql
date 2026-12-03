const express = require('express');
const mongoose = require('mongoose');
const Libro = require('../models/Libro');
const Perfil = require('../models/Perfil');
const Genero = require('../models/Genero');
require('../models/Autor');
require('../models/Editorial');
const { sesionOpcional } = require('../middleware/sesion');

const router = express.Router();

function consultarLibrosOrdenados(filtro, limite) {
  return Libro.find(filtro)
    .populate('autor', 'nombre_completo nacionalidad')
    .populate('genero', 'nombre_genero descripcion')
    .populate('editorialInfo')
    .sort({ calificacion_promedio: -1, titulo: 1 })
    .limit(limite);
}

async function resolverGenerosFavoritos(favoritos) {
  const valores = Array.isArray(favoritos)
    ? [...new Set(favoritos.filter((v) => typeof v === 'string' && v.trim()).map((v) => v.trim()))]
    : [];

  if (!valores.length) {
    return { ids: [], nombres: [] };
  }

  const idsDirectos = valores.filter((v) => mongoose.isObjectIdOrHexString(v));
  const nombresDirectos = valores.filter((v) => !mongoose.isObjectIdOrHexString(v));

  const condiciones = [];
  if (idsDirectos.length) condiciones.push({ _id: { $in: idsDirectos } });
  if (nombresDirectos.length) {
    condiciones.push({ nombre_genero: { $in: nombresDirectos } });
    condiciones.push({ nombre: { $in: nombresDirectos } });
    condiciones.push({ nombres_anteriores: { $in: nombresDirectos } });
  }

  const generosEncontrados = condiciones.length
    ? await Genero.find({ $or: condiciones }).select('nombre_genero nombre')
    : [];

  const ids = generosEncontrados.map((g) => g._id);
  const nombres = generosEncontrados
    .map((g) => g.nombre_genero || g.nombre)
    .filter(Boolean);

  return { ids, nombres };
}

// Módulo 16: Recomendaciones según géneros favoritos del perfil (o respaldo del catálogo).
router.get('/', sesionOpcional, async (req, res) => {
  const limiteSolicitado = Number.parseInt(req.query.limite, 10);
  const limite = Number.isInteger(limiteSolicitado) && limiteSolicitado > 0
    ? Math.min(limiteSolicitado, 12)
    : 4;

  const sesionActiva = Boolean(req.usuario);
  const esAdmin = req.usuario?.rol === 'admin';

  if (sesionActiva && !esAdmin) {
    const perfil = await Perfil.findOne({ usuario_id: req.usuario._id }).select('generos_favoritos');
    const { ids, nombres } = await resolverGenerosFavoritos(perfil?.generos_favoritos);

    if (ids.length) {
      const recomendados = await consultarLibrosOrdenados({ genero: { $in: ids } }, limite);

      if (recomendados.length) {
        return res.json({
          origen: 'preferencias',
          sesion_activa: true,
          generos: nombres,
          libros: recomendados
        });
      }

      const respaldo = await consultarLibrosOrdenados({}, limite);
      return res.json({
        origen: 'catalogo_sin_coincidencias',
        sesion_activa: true,
        generos: nombres,
        libros: respaldo
      });
    }
  }

  const librosCatalogo = await consultarLibrosOrdenados({}, limite);
  res.json({
    origen: esAdmin ? 'catalogo_admin' : 'catalogo',
    sesion_activa: sesionActiva,
    generos: [],
    libros: librosCatalogo
  });
});

router.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  console.error('Error al obtener recomendaciones:', error.name);
  res.status(500).json({ mensaje: 'No se pudieron cargar las recomendaciones. Inténtalo de nuevo.' });
});

module.exports = router;
