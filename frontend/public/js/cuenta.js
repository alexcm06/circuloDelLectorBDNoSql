import { API } from "./confi.js";

const pagina = document.body.dataset.pagina;

async function solicitar(url, { metodo = "GET", datos, cuenta = true } = {}) {
  const opciones = { method: metodo, credentials: cuenta ? "include" : "omit" };
  if (datos !== undefined) {
    opciones.headers = { "Content-Type": "application/json" };
    opciones.body = JSON.stringify(datos);
  }

  let respuesta;
  try {
    respuesta = await fetch(url, opciones);
  } catch {
    throw new Error("No se pudo conectar con la API. Inténtalo de nuevo.");
  }

  if (respuesta.status === 204) return;
  const contenido = await respuesta.json().catch(() => null);
  if (!respuesta.ok || contenido === null) {
    throw Object.assign(new Error(contenido?.mensaje || "No se pudo completar la solicitud."), { estado: respuesta.status });
  }
  return contenido;
}

function mostrarMensaje(elemento, mensaje, tipo) {
  elemento.classList.remove("alert-light", "alert-success", "alert-danger", "d-none");
  elemento.classList.add(`alert-${tipo}`);
  elemento.textContent = mensaje;
}

function volverAlInicio(error) {
  if (error.estado !== 401 || pagina !== "perfil") return false;
  window.location.replace("index.html?sesion=1");
  return true;
}

function alEnviar(formulario, tarea) {
  const campos = formulario.querySelector("fieldset");
  const aviso = formulario.querySelector("[data-mensaje]");

  formulario.addEventListener("submit", async (evento) => {
    evento.preventDefault();
    if (campos.disabled) return;
    const datos = new FormData(formulario);
    campos.disabled = true;
    aviso.classList.add("d-none");
    try {
      const mensaje = await tarea(datos);
      if (mensaje) mostrarMensaje(aviso, mensaje, "success");
    } catch (error) {
      if (!volverAlInicio(error)) mostrarMensaje(aviso, error.message, "danger");
    } finally {
      campos.disabled = false;
    }
  });
}

function iniciarPaginaAcceso() {
  const formulario = document.querySelector("#formInicio");
  const aviso = formulario.querySelector("[data-mensaje]");
  const parametros = new URLSearchParams(window.location.search);

  if (parametros.has("registro")) {
    mostrarMensaje(aviso, "Cuenta creada. Ya puedes iniciar sesión.", "success");
  } else {
    if (parametros.has("eliminada")) {
      mostrarMensaje(aviso, "Tu cuenta fue eliminada.", "success");
    } else if (parametros.has("sesion")) {
      mostrarMensaje(aviso, "Inicia sesión para acceder a tu cuenta.", "light");
    }
    solicitar(`${API.Usuarios}/me`).then(() => window.location.replace("perfil.html")).catch(() => {});
  }

  alEnviar(formulario, async (datos) => {
    await solicitar(`${API.Usuarios}/login`, { metodo: "POST", datos: Object.fromEntries(datos) });
    window.location.replace("perfil.html");
  });
}

function iniciarPaginaRegistro() {
  alEnviar(document.querySelector("#formRegistro"), async (datos) => {
    const { confirmacion, ...cuenta } = Object.fromEntries(datos);
    if (cuenta.contrasena !== confirmacion) throw new Error("Las contraseñas deben coincidir.");

    await solicitar(API.Usuarios, { metodo: "POST", datos: cuenta });
    window.location.replace("index.html?registro=1");
  });
}

function rellenar(formulario, valores, nombres) {
  for (const nombre of nombres) formulario.elements[nombre].value = valores[nombre] ?? "";
}

function mostrarGeneros(lista, generos, favoritos) {
  const activos = new Map();
  const nombres = new Map();
  for (const genero of generos) {
    const nombre = genero.nombre_genero || genero.nombre;
    if (!nombre) continue;
    nombres.set(genero._id, nombre);
    if (genero.activo !== false) activos.set(genero._id, nombre);
  }

  const seleccion = new Set(favoritos.map(valor => {
    if (nombres.has(valor)) return valor;
    for (const [id, nombre] of activos) {
      if (nombre === valor) return id;
    }
    return valor;
  }));

  lista.replaceChildren();
  for (const valor of seleccion) {
    if (!activos.has(valor)) {
      const nombre = nombres.get(valor) || (/^[a-f0-9]{24}$/i.test(valor) ? "Género" : valor);
      activos.set(valor, `${nombre} (no disponible)`);
    }
  }

  for (const [valor, nombre] of activos) {
    const etiqueta = document.createElement("label");
    etiqueta.className = "form-check";
    const casilla = document.createElement("input");
    casilla.className = "form-check-input";
    casilla.type = "checkbox";
    casilla.name = "generos_favoritos";
    casilla.value = valor;
    casilla.checked = seleccion.has(valor);
    etiqueta.append(casilla, nombre);
    lista.append(etiqueta);
  }

  return activos.size > 0;
}

function iniciarPaginaPerfil() {
  const cuenta = document.querySelector("#formCuenta");
  const perfil = document.querySelector("#formPerfil");
  const preferencias = document.querySelector("#formPreferencias");
  const salir = document.querySelector("#formSalir");
  const eliminar = document.querySelector("#formEliminarCuenta");
  const titulo = document.querySelector("#tituloPagina");
  const nombreBienvenida = document.createElement("strong");
  const contenido = document.querySelector("#contenidoPerfil");
  const estadoPagina = document.querySelector("#estadoPagina");
  const estadoGeneros = document.querySelector("#estadoGeneros");
  const reintentarCuenta = document.querySelector("#reintentarCuenta");
  const reintentarGeneros = document.querySelector("#reintentarGeneros");
  const listaGeneros = document.querySelector("#listaGeneros");
  const camposGeneros = preferencias.querySelector("fieldset");
  const datosCuenta = ["nombre_usuario", "correo"];
  const datosPerfil = ["pais", "foto_url", "biografia"];
  let generos = [];
  let favoritos = [];

  function mostrarCuenta(usuario) {
    rellenar(cuenta, usuario, datosCuenta);
    nombreBienvenida.textContent = usuario.nombre_usuario;
    titulo.replaceChildren("Bienvenido, ", nombreBienvenida);
  }

  function actualizarLista() {
    const hayOpciones = mostrarGeneros(listaGeneros, generos, favoritos);
    camposGeneros.hidden = !hayOpciones;
    estadoGeneros.textContent = hayOpciones ? "Elige todos los géneros que quieras guardar." : "Por ahora no hay géneros disponibles.";
  }

  async function cargarGeneros() {
    reintentarGeneros.hidden = true;
    estadoGeneros.textContent = "Cargando géneros…";
    try {
      generos = await solicitar(API.Generos, { cuenta: false });
      actualizarLista();
    } catch {
      estadoGeneros.textContent = "No se pudieron cargar los géneros.";
      reintentarGeneros.hidden = false;
    }
  }

  async function cargarCuenta() {
    reintentarCuenta.hidden = true;
    mostrarMensaje(estadoPagina, "Cargando tu cuenta…", "light");
    try {
      const [usuario, perfilGuardado] = await Promise.all([
        solicitar(`${API.Usuarios}/me`),
        solicitar(`${API.Perfiles}/me`)
      ]);
      mostrarCuenta(usuario);
      rellenar(perfil, perfilGuardado, datosPerfil);
      favoritos = Array.isArray(perfilGuardado.generos_favoritos) ? perfilGuardado.generos_favoritos : [];
      estadoPagina.classList.add("d-none");
      contenido.hidden = false;
      salir.hidden = false;
      await cargarGeneros();
    } catch (error) {
      if (volverAlInicio(error)) return;
      mostrarMensaje(estadoPagina, error.message, "danger");
      reintentarCuenta.hidden = false;
    }
  }

  alEnviar(cuenta, async (datos) => {
    const respuesta = await solicitar(`${API.Usuarios}/me`, { metodo: "PUT", datos: Object.fromEntries(datos) });
    mostrarCuenta(respuesta.data);
    return respuesta.mensaje;
  });
  alEnviar(perfil, async (datos) => {
    const respuesta = await solicitar(`${API.Perfiles}/me`, { metodo: "PUT", datos: Object.fromEntries(datos) });
    rellenar(perfil, respuesta.data, datosPerfil);
    return respuesta.mensaje;
  });
  alEnviar(preferencias, async (datos) => {
    const respuesta = await solicitar(`${API.Perfiles}/me/preferencias`, {
      metodo: "PUT",
      datos: { generos_favoritos: datos.getAll("generos_favoritos") }
    });
    favoritos = respuesta.data.generos_favoritos;
    actualizarLista();
    return respuesta.mensaje;
  });
  alEnviar(salir, async () => {
    await solicitar(`${API.Usuarios}/logout`, { metodo: "POST" });
    window.location.replace("index.html");
  });
  alEnviar(eliminar, async () => {
    if (!window.confirm("¿Eliminar tu cuenta y tu perfil de forma permanente?")) return;
    await solicitar(`${API.Usuarios}/me`, { metodo: "DELETE" });
    window.location.replace("index.html?eliminada=1");
  });

  reintentarCuenta.addEventListener("click", cargarCuenta);
  reintentarGeneros.addEventListener("click", cargarGeneros);
  cargarCuenta();
}

if (pagina === "inicio") iniciarPaginaAcceso();
if (pagina === "registro") iniciarPaginaRegistro();
if (pagina === "perfil") iniciarPaginaPerfil();
