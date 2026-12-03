import { API } from "./confi.js";
import { solicitar } from "./http.js";
import { escaparHTML, obtenerAutor, obtenerGenero, obtenerPortada, configurarPortadas } from "./libros.js";

const estados = {
  pendiente: { nombre: "Pendiente", titulo: "Lecturas pendientes" },
  en_lectura: { nombre: "En lectura", titulo: "Libros en lectura" },
  leido: { nombre: "Leído", titulo: "Libros leídos" }
};

function mostrarMensaje(elemento, texto, tipo = "danger") {
  elemento.classList.remove("alert-light", "alert-success", "alert-danger", "d-none");
  elemento.classList.add("alert", `alert-${tipo}`);
  elemento.textContent = texto;
}

function mostrarAcceso(contenedor) {
  contenedor.replaceChildren();
  const aviso = document.createElement("div");
  aviso.className = "alert alert-info";
  const enlace = document.createElement("a");
  enlace.href = "login.html?sesion=1";
  enlace.textContent = "Inicia sesión";
  enlace.className = "alert-link";
  aviso.append(enlace, " para guardar y consultar tus lecturas.");
  contenedor.append(aviso);
}

// Se usa tanto en el detalle del catálogo como en las tarjetas de Mis lecturas.
function crearFormulario(contenedor, libroId, lectura, alCambiar = () => {}) {
  contenedor.innerHTML = `
    <form method="post">
      <fieldset>
        <label class="form-label" for="estadoLectura-${escaparHTML(libroId)}">Estado de lectura</label>
        <select class="form-select mb-3" id="estadoLectura-${escaparHTML(libroId)}" name="estado">
          ${Object.entries(estados).map(([valor, datos]) => `<option value="${valor}">${datos.nombre}</option>`).join("")}
        </select>
        <div class="d-flex flex-wrap gap-2">
          <button class="btn btn-primary" type="submit">${lectura ? "Cambiar estado" : "Guardar lectura"}</button>
          <button class="btn btn-outline-danger" type="button" data-eliminar ${lectura ? "" : "hidden"}>Eliminar lectura</button>
        </div>
      </fieldset>
      <div class="alert d-none mt-3 mb-0" data-mensaje role="status"></div>
    </form>`;

  const formulario = contenedor.querySelector("form");
  const campos = formulario.querySelector("fieldset");
  const aviso = formulario.querySelector("[data-mensaje]");
  const botonGuardar = formulario.querySelector('[type="submit"]');
  const botonEliminar = formulario.querySelector("[data-eliminar]");
  const seleccion = formulario.elements.estado;
  seleccion.value = lectura?.estado || "pendiente";

  async function ejecutar(tarea) {
    if (campos.disabled) return;
    campos.disabled = true;
    aviso.classList.add("d-none");
    try {
      await tarea();
    } catch (error) {
      if (error.estado === 401) mostrarAcceso(contenedor);
      else mostrarMensaje(aviso, error.message);
    } finally {
      campos.disabled = false;
    }
  }

  formulario.addEventListener("submit", evento => {
    evento.preventDefault();
    ejecutar(async () => {
      const respuesta = await solicitar(lectura ? `${API.Lecturas}/${lectura._id}` : API.Lecturas, {
        metodo: lectura ? "PATCH" : "POST",
        datos: { libro_id: libroId, estado: seleccion.value }
      });
      lectura = respuesta.data;
      seleccion.value = lectura.estado;
      botonGuardar.textContent = "Cambiar estado";
      botonEliminar.hidden = false;
      mostrarMensaje(aviso, respuesta.mensaje, "success");
      alCambiar(lectura, respuesta.mensaje);
    });
  });

  botonEliminar.addEventListener("click", () => {
    if (!lectura || campos.disabled || !window.confirm("¿Eliminar este libro de tus lecturas?")) return;
    ejecutar(async () => {
      await solicitar(`${API.Lecturas}/${lectura._id}`, { metodo: "DELETE" });
      lectura = null;
      seleccion.value = "pendiente";
      botonGuardar.textContent = "Guardar lectura";
      botonEliminar.hidden = true;
      const mensaje = "Lectura eliminada. El libro sigue disponible en el catálogo.";
      mostrarMensaje(aviso, mensaje, "success");
      alCambiar(null, mensaje);
    });
  });
}

export async function mostrarAccionesLectura(contenedor, libroId) {
  contenedor.textContent = "Consultando tu estado de lectura...";
  try {
    const lecturas = await solicitar(`${API.Lecturas}?libro_id=${encodeURIComponent(libroId)}`);
    crearFormulario(contenedor, libroId, lecturas[0]);
    const enlace = document.createElement("a");
    enlace.href = "lecturas.html";
    enlace.className = "d-inline-block mt-3";
    enlace.textContent = "Ver mis lecturas";
    contenedor.append(enlace);
  } catch (error) {
    if (error.estado === 401) mostrarAcceso(contenedor);
    else {
      mostrarMensaje(contenedor, error.message);
      const reintentar = document.createElement("button");
      reintentar.type = "button";
      reintentar.className = "btn btn-outline-secondary ms-2";
      reintentar.textContent = "Reintentar";
      reintentar.addEventListener("click", () => {
        contenedor.className = "";
        mostrarAccionesLectura(contenedor, libroId);
      });
      contenedor.append(reintentar);
    }
  }
}

function iniciarPaginaLecturas() {
  const contenedor = document.getElementById("contenedorLecturas");
  const aviso = document.getElementById("mensajeLecturas");
  const reintentar = document.getElementById("reintentarLecturas");
  const solicitado = new URLSearchParams(window.location.search).get("estado");
  const estado = Object.hasOwn(estados, solicitado) ? solicitado : "pendiente";
  let lecturas = [];

  document.getElementById("tituloEstado").textContent = estados[estado].titulo;

  function renderizar() {
    document.querySelectorAll("#estadosLectura a").forEach(enlace => {
      const valor = enlace.dataset.estado;
      const cantidad = lecturas.filter(lectura => lectura.estado === valor).length;
      enlace.textContent = `${estados[valor].titulo} (${cantidad})`;
      enlace.classList.toggle("active", valor === estado);
      if (valor === estado) enlace.setAttribute("aria-current", "page");
    });

    contenedor.replaceChildren();
    const visibles = lecturas.filter(lectura => lectura.estado === estado);
    if (!visibles.length) {
      contenedor.innerHTML = '<div class="col-12"><div class="alert alert-info text-center py-4">Todavía no tienes libros en esta sección. Puedes agregarlos desde el catálogo.</div></div>';
      return;
    }

    for (const lectura of visibles) {
      const libro = lectura.libro_id;
      const columna = document.createElement("div");
      columna.className = "col-sm-6 col-md-4 col-lg-3";
      columna.innerHTML = `
        <article class="card h-100 shadow-sm tarjeta-libro">
          <div class="contenedor-portada">
            <img class="portada-libro" src="${escaparHTML(obtenerPortada(libro || {}))}"
              alt="Portada de ${escaparHTML(libro?.titulo || "Libro no disponible")}" loading="lazy" />
          </div>
          <div class="card-body d-flex flex-column">
            <span class="badge bg-primary-subtle text-primary-emphasis mb-2 align-self-start">${escaparHTML(libro ? obtenerGenero(libro) : "No disponible")}</span>
            <h3 class="card-title">${escaparHTML(libro?.titulo || "Libro no disponible")}</h3>
            <p class="text-secondary mb-3">${escaparHTML(libro ? obtenerAutor(libro) : "Este libro ya no está en el catálogo.")}</p>
            ${libro ? `<a class="btn btn-outline-secondary mb-3" href="catalogo.html?libro=${encodeURIComponent(libro._id)}">Ver detalle</a>` : ""}
            <div class="mt-auto" data-acciones></div>
          </div>
        </article>`;
      contenedor.append(columna);
      crearFormulario(columna.querySelector("[data-acciones]"), libro?._id || lectura._id, lectura, (actualizada, mensaje) => {
        lecturas = lecturas.filter(item => item._id !== lectura._id);
        if (actualizada) lecturas.unshift(actualizada);
        renderizar();
        mostrarMensaje(aviso, mensaje, "success");
      });
    }
    configurarPortadas(contenedor);
  }

  async function cargar() {
    reintentar.hidden = true;
    mostrarMensaje(aviso, "Cargando tus lecturas...", "light");
    try {
      lecturas = await solicitar(API.Lecturas);
      renderizar();
      aviso.classList.add("d-none");
    } catch (error) {
      if (error.estado === 401) mostrarAcceso(aviso);
      else {
        mostrarMensaje(aviso, error.message);
        reintentar.hidden = false;
      }
    }
  }

  reintentar.addEventListener("click", cargar);
  cargar();
}

if (document.body.dataset.pagina === "lecturas") iniciarPaginaLecturas();
