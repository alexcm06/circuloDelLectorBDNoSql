const express = require('express');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const Usuario = require('../models/Usuario');
const Perfil = require('../models/Perfil');
const Sesion = require('../models/Sesion');
const Lectura = require('../models/Lectura');
const ListaLectura = require('../models/ListaLectura');
const Resena = require('../models/Resena');
const Calificacion = require('../models/Calificacion');
const { recalcularPromedioLibro } = require('./calificacionRoutes');
const { iniciarSesion, cerrarSesion, limpiarCookieSesion, exigirSesion, exigirAdmin } = require('../middleware/sesion');

const router = express.Router();
const formatoCorreo = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const formatoBcrypt = /^\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53}$/;

function datosCuenta(body) {
  const nombre_usuario = typeof body?.nombre_usuario === 'string' ? body.nombre_usuario.trim() : '';
  const correo = typeof body?.correo === 'string' ? body.correo.trim().toLowerCase() : '';

  if (!nombre_usuario || nombre_usuario.length > 80) {
    throw Object.assign(new Error('Escribe un nombre de usuario de hasta 80 caracteres.'), { status: 400 });
  }
  if (correo.length > 254 || !formatoCorreo.test(correo)) {
    throw Object.assign(new Error('Escribe un correo electrónico válido.'), { status: 400 });
  }

  return { nombre_usuario, correo };
}

router.post('/', async (req, res) => {
  const datos = datosCuenta(req.body);
  const contrasena = req.body?.contrasena;
  if (typeof contrasena !== 'string' || contrasena.length < 8 || bcrypt.truncates(contrasena)) {
    return res.status(400).json({ mensaje: 'Usa una contraseña de al menos 8 caracteres y hasta 72 bytes.' });
  }

  const contrasena_hash = await bcrypt.hash(contrasena, 12);
  const usuario = await Usuario.create({ ...datos, contrasena_hash });
  const data = usuario.toObject();
  delete data.contrasena_hash;
  res.status(201).json({ mensaje: 'Cuenta creada correctamente.', data });
});

router.post('/login', async (req, res) => {
  const { correo, contrasena } = req.body ?? {};
  if (typeof correo !== 'string' || typeof contrasena !== 'string' || !correo.trim() || !contrasena || bcrypt.truncates(contrasena)) {
    return res.status(400).json({ mensaje: 'Escribe un correo y una contraseña válidos.' });
  }

  const usuario = await Usuario.findOne({ correo: correo.trim().toLowerCase() }).select('+contrasena_hash');
  if (usuario?.estado !== 'activo' || !formatoBcrypt.test(usuario.contrasena_hash) ||
      !await bcrypt.compare(contrasena, usuario.contrasena_hash)) {
    return res.status(401).json({ mensaje: 'El correo o la contraseña son incorrectos.' });
  }

  await iniciarSesion(req, res, usuario);
  res.sendStatus(204);
});

router.post('/logout', cerrarSesion);

router.use(exigirSesion);

router.get('/me', (req, res) => res.json(req.usuario));

async function actualizarCuenta(req, res) {
  const usuario = await Usuario.findByIdAndUpdate(
    req.params.id ?? req.usuario._id,
    { $set: datosCuenta(req.body) },
    { returnDocument: 'after', runValidators: true }
  );
  if (!usuario) return res.status(404).json({ mensaje: 'Usuario no encontrado.' });

  res.json({ mensaje: 'Cuenta actualizada correctamente.', data: usuario });
}

router.put('/me', actualizarCuenta);

router.delete('/me', async (req, res) => {
  const usuario_id = req.usuario._id;
  const librosCalificados = await Calificacion.distinct('libro_id', { usuario_id });

  const borrarDatosCuenta = async (opciones = {}) => {
    await Usuario.deleteOne({ _id: usuario_id }, opciones);
    await Perfil.deleteMany({ usuario_id }, opciones);
    await Sesion.deleteMany({ usuario_id }, opciones);
    await Lectura.deleteMany({ usuario_id }, opciones);
    await ListaLectura.deleteMany({ usuario_id }, opciones);
    await Resena.deleteMany({ usuario_id }, opciones);
    await Calificacion.deleteMany({ usuario_id }, opciones);
  };

  try {
    await mongoose.connection.transaction(async (transaccion) => {
      await borrarDatosCuenta({ session: transaccion });
    });
  } catch (error) {
    // En MongoDB local standalone no hay replica set para transacciones multi-documento.
    const sinTransacciones = error.code === 20 || error.codeName === 'IllegalOperation' ||
      /replica set|retryable writes/i.test(error.message || '');
    if (!sinTransacciones) throw error;
    await borrarDatosCuenta();
  }

  await Promise.all(librosCalificados.map((libroId) => recalcularPromedioLibro(libroId)));

  limpiarCookieSesion(res);
  res.sendStatus(204);
});

router.get('/', exigirAdmin, async (req, res) => {
  res.json(await Usuario.find());
});

router.param('id', (req, res, next, id) => {
  if (!mongoose.isObjectIdOrHexString(id)) {
    return res.status(400).json({ mensaje: 'Id inválido.' });
  }
  if (req.usuario.rol !== 'admin' && !req.usuario._id.equals(id)) {
    return res.status(403).json({ mensaje: 'No tienes acceso a esta cuenta.' });
  }
  next();
});

router.get('/:id', async (req, res) => {
  const usuario = await Usuario.findById(req.params.id);
  if (!usuario) return res.status(404).json({ mensaje: 'Usuario no encontrado.' });
  res.json(usuario);
});

router.put('/:id', actualizarCuenta);

router.delete('/:id', exigirAdmin, async (req, res) => {
  const usuario = await Usuario.findByIdAndDelete(req.params.id);
  if (!usuario) return res.status(404).json({ mensaje: 'Usuario no encontrado.' });
  res.json({ mensaje: 'Usuario eliminado correctamente.', data: usuario });
});

module.exports = router;
