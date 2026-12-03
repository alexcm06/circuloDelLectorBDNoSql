const { createHash, randomBytes } = require('node:crypto');
const Sesion = require('../models/Sesion');
const Usuario = require('../models/Usuario');

const nombreCookie = 'circulo_lector_sesion';
const duracion = 8 * 60 * 60 * 1000;
const opcionesCookie = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'strict',
  path: '/api'
};

function hashToken(token) {
  return createHash('sha256').update(token).digest('hex');
}

function idSesion(req) {
  const cookie = req.get('Cookie')?.match(/(?:^|;\s*)circulo_lector_sesion=([a-f0-9]{64})(?:;|$)/);
  return cookie ? hashToken(cookie[1]) : null;
}

async function iniciarSesion(req, res, usuario) {
  const anterior = idSesion(req);
  if (anterior) await Sesion.deleteOne({ _id: anterior });

  const token = randomBytes(32).toString('hex');
  await Sesion.create({
    _id: hashToken(token),
    usuario_id: usuario._id,
    expira: new Date(Date.now() + duracion)
  });
  res.cookie(nombreCookie, token, { ...opcionesCookie, maxAge: duracion });
}

async function cerrarSesion(req, res) {
  const id = idSesion(req);
  if (id) await Sesion.deleteOne({ _id: id });
  limpiarCookieSesion(res);
  res.sendStatus(204);
}

function limpiarCookieSesion(res) {
  res.clearCookie(nombreCookie, opcionesCookie);
}

async function obtenerUsuarioSesion(req) {
  const id = idSesion(req);
  const sesion = id && await Sesion.findOne({ _id: id, expira: { $gt: new Date() } });
  const usuario = sesion && await Usuario.findById(sesion.usuario_id);
  return usuario?.estado === 'activo' ? usuario : null;
}

async function exigirSesion(req, res, next) {
  const usuario = await obtenerUsuarioSesion(req);
  if (!usuario) {
    return res.status(401).json({ mensaje: 'Inicia sesión para continuar.' });
  }

  req.usuario = usuario;
  next();
}

async function sesionOpcional(req, res, next) {
  req.usuario = await obtenerUsuarioSesion(req);
  next();
}

function exigirAdmin(req, res, next) {
  if (req.usuario.rol !== 'admin') {
    return res.status(403).json({ mensaje: 'No tienes acceso a este recurso.' });
  }
  next();
}

function exigirLector(req, res, next) {
  if (req.usuario.rol === 'admin') {
    return res.status(403).json({ mensaje: 'Esta función está disponible para cuentas lectoras.' });
  }
  next();
}

module.exports = { iniciarSesion, cerrarSesion, limpiarCookieSesion, exigirSesion, sesionOpcional, exigirAdmin, exigirLector };
