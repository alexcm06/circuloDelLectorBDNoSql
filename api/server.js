const path = require("node:path");
require("dotenv").config({ path: path.join(__dirname, ".env") });

const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");
const Usuario = require("./models/Usuario");
const Perfil = require("./models/Perfil");
const Sesion = require("./models/Sesion");
const Lectura = require("./models/Lectura");
const ListaLectura = require("./models/ListaLectura");
const Resena = require("./models/Resena");
const Calificacion = require("./models/Calificacion");

const libroRoutes = require("./routes/libroRoutes");
const autorRoutes = require("./routes/autorRoutes");
const generoRoutes = require("./routes/generoRoutes");
const editorialRoutes = require("./routes/editorialRoutes");
const perfilRoutes = require("./routes/perfilRoutes");
const usuarioRoutes = require("./routes/usuarioRoutes");
const lecturaRoutes = require("./routes/lecturaRoutes");
const listaRoutes = require("./routes/listaRoutes");
const resenaRoutes = require("./routes/resenaRoutes");
const calificacionRoutes = require("./routes/calificacionRoutes");
const recomendacionRoutes = require("./routes/recomendacionRoutes");

const app = express();
const PORT = process.env.PORT || 3000;
const origenFrontend = process.env.FRONTEND_ORIGIN || "http://localhost:5002";
const opcionesCorsCuenta = { origin: origenFrontend, credentials: true };
const rutasCuenta = [
  "/api/usuarios",
  "/api/perfiles",
  "/api/lecturas",
  "/api/listas",
  "/api/resenas",
  "/api/calificaciones",
  "/api/recomendaciones"
];
const rutasGestionCatalogo = ["/api/libros", "/api/autores", "/api/editoriales", "/api/generos"];

function validarOrigenCuenta(req, res, next) {
  res.set("Cache-Control", "no-store");
  const origen = req.get("Origin");
  if (origen && origen !== origenFrontend) {
    return res.status(403).json({ mensaje: "Origen no permitido." });
  }
  next();
}

app.use(rutasCuenta, cors(opcionesCorsCuenta), validarOrigenCuenta, express.json());

app.use("/api/usuarios", usuarioRoutes);
app.use("/api/perfiles", perfilRoutes);
app.use("/api/lecturas", lecturaRoutes);
app.use("/api/listas", listaRoutes);
app.use("/api/resenas", resenaRoutes);
app.use("/api/calificaciones", calificacionRoutes);
app.use("/api/recomendaciones", recomendacionRoutes);

function esEscrituraCatalogo(req) {
  const metodo = req.method === "OPTIONS" ? req.get("Access-Control-Request-Method") : req.method;
  return ["POST", "PUT", "PATCH", "DELETE"].includes(metodo);
}

app.use(rutasGestionCatalogo, cors((req, callback) => {
  callback(null, esEscrituraCatalogo(req) ? opcionesCorsCuenta : {});
}), (req, res, next) => {
  if (esEscrituraCatalogo(req)) return validarOrigenCuenta(req, res, next);
  next();
}, express.json());
app.use("/api/libros", libroRoutes);
app.use("/api/autores", autorRoutes);
app.use("/api/editoriales", editorialRoutes);
app.use("/api/generos", generoRoutes);

app.use([...rutasCuenta, ...rutasGestionCatalogo], (error, req, res, next) => {
  if (res.headersSent) return next(error);
  if (error.code === 11000) {
    return res.status(409).json({ mensaje: "El correo o el nombre de usuario ya está en uso." });
  }
  if (error.type === "entity.parse.failed") {
    return res.status(400).json({ mensaje: "Los datos enviados no tienen un formato válido." });
  }
  if ([400, 409, 413].includes(error.status)) {
    return res.status(error.status).json({ mensaje: error.message });
  }

  console.error("Error al procesar la solicitud:", error.name);
  res.status(500).json({ mensaje: "No se pudo procesar la solicitud. Inténtalo de nuevo." });
});

app.use(cors());
app.use(express.json());

app.get("/", (req, res) => {
  res.json({ mensaje: "API Círculo Lector activa" });
});

mongoose
  .connect(process.env.MONGO_URI)
  .then(() => Promise.all([
    Usuario.init(),
    Perfil.init(),
    Sesion.init(),
    Lectura.init(),
    ListaLectura.init(),
    Resena.init(),
    Calificacion.init()
  ]))
  .then(() => {
    console.log("BD NoSQL conectada");
    app.listen(PORT, () => {
      console.log(`Server API http://localhost:${PORT}`);
    });
  })
  .catch((error) => {
    console.error("Error al conectar BD:", error.message);
  });
