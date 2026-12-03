
import { API } from "./confi.js";
import { solicitar } from "./http.js";
import { obtenerUsuarioActual } from "./sesion.js";
import { escaparHTML, obtenerAutor, obtenerGenero, obtenerPortada, configurarPortadas } from "./libros.js";
import { mostrarAccionesLectura } from "./lecturas.js";
import { mostrarAccionesListas } from "./listas.js";
import { mostrarSeccionResenas } from "./resenas.js";

let peticionLibros = null;
let peticionDetalle = null;
let temporizadorBusqueda;
let libroDetalle;
let edicionLibro;
const librosEnEliminacion = new Set();
const permisoAdmin = obtenerUsuarioActual().then(usuario => usuario.rol === "admin").catch(() => false);

// Inicialización
$(document).ready(function () {

  const libro = new URLSearchParams(window.location.search).get("libro");
  if (libro) verDetalleLibro(libro);

  cargarFiltros();
  consultarLibros();
  permisoAdmin.then(esAdmin => {
    if (esAdmin) iniciarGestionCatalogo();
  });

  // Buscador por título
  $("#inputBuscar").on("input", function () {
    clearTimeout(temporizadorBusqueda);

    temporizadorBusqueda = setTimeout(function () {
      consultarLibros();
    }, 350);
  });

  // Filtros
  $("#filtroGenero, #filtroAutor").on("change", function () {
    clearTimeout(temporizadorBusqueda);
    consultarLibros();
  });

  // Limpiar búsqueda y filtros
  $("#btnLimpiarFiltros").on("click", function () {
    clearTimeout(temporizadorBusqueda);

    $("#inputBuscar").val("");
    $("#filtroGenero").val("");
    $("#filtroAutor").val("");

    consultarLibros();
  });

  // Botones de detalle
  $("#contenedorCatalogo").on(
    "click",
    ".btn-detalle-libro",
    function () {
      verDetalleLibro($(this).attr("data-id"));
    }
  );

});

function iniciarGestionCatalogo() {
  $("#btnAgregarLibro").removeClass("d-none").on("click", () => abrirEditorLibro());
  $("#btnEditarLibro").on("click", () => abrirEditorLibro({ libro: libroDetalle }));
  $("#contenedorCatalogo").on("click", ".btn-editar-libro", evento => {
    const { id } = evento.currentTarget.dataset;
    if (!librosEnEliminacion.has(id)) abrirEditorLibro({ id });
  });
  $("#contenedorCatalogo").on("click", ".btn-eliminar-libro", eliminarLibro);
  document.getElementById("formLibro").addEventListener("submit", guardarLibro);
  document.getElementById("modalDetalleLibro").addEventListener("hide.bs.modal", () => {
    edicionLibro = null;
    libroDetalle = null;
  });
}

function mostrarMensajeEditor(formulario, mensaje, tipo) {
  const aviso = formulario.querySelector("[data-mensaje]");
  aviso.className = mensaje ? `alert alert-${tipo}` : "alert d-none";
  aviso.textContent = mensaje;
}

function cargarOpcionesEditor(selector, opciones, valorActual, nombreActual, textoInicial = "Selecciona una opción") {
  selector.replaceChildren(new Option(textoInicial, ""));
  for (const [valor, nombre] of opciones) {
    if (valor && nombre) selector.add(new Option(nombre, valor));
  }
  if (valorActual && !Array.from(selector.options).some(opcion => opcion.value === valorActual)) {
    selector.add(new Option(`${nombreActual} (no disponible)`, valorActual));
  }
  selector.value = valorActual;
}

async function abrirEditorLibro({ id, libro } = {}) {
  peticionDetalle?.abort();
  peticionDetalle = null;
  libroDetalle = null;
  const edicion = { id: id ?? libro?._id };
  edicionLibro = edicion;

  const formulario = document.getElementById("formLibro");
  const campos = formulario.querySelector("fieldset");
  formulario.reset();
  campos.disabled = true;
  mostrarMensajeEditor(formulario, "Cargando formulario…", "light");
  $("#tituloModalDetalle").text(edicion.id ? "Editar libro" : "Agregar libro");
  $("#cuerpoModalDetalle, #btnEditarLibro, #errorEliminarLibro, #estadoCatalogo").addClass("d-none");
  formulario.classList.remove("d-none");
  bootstrap.Modal.getOrCreateInstance(document.getElementById("modalDetalleLibro")).show();

  try {
    const [autores, generos, editoriales, datosLibro] = await Promise.all([
      solicitar(API.Autores, { cuenta: false }),
      solicitar(API.Generos, { cuenta: false }),
      solicitar(API.Editoriales, { cuenta: false }).catch(() => null),
      id ? solicitar(`${API.Libros}/${encodeURIComponent(id)}`, { cuenta: false }) : libro
    ]);
    if (edicionLibro !== edicion) return;

    const libroActual = datosLibro?.data ?? datosLibro;
    const autorId = String(libroActual?.autor?._id ?? libroActual?.autor ?? "");
    const generoId = String(libroActual?.genero?._id ?? libroActual?.genero ?? "");
    const editorialActual = libroActual?.editorial ?? "";
    const opcionesAutores = autores.map(autor => [autor._id, autor.nombre_completo || autor.nombre]);
    const opcionesGeneros = generos.map(genero => [genero._id, genero.nombre_genero || genero.nombre]);
    const nombresEditoriales = new Set((editoriales ?? []).map(editorial => editorial.nombre_editorial));
    const opcionesEditoriales = Array.from(nombresEditoriales, nombre => [nombre, nombre]);
    cargarOpcionesEditor(formulario.elements.autor, opcionesAutores, autorId, obtenerAutor(libroActual || {}));
    cargarOpcionesEditor(formulario.elements.genero, opcionesGeneros, generoId, obtenerGenero(libroActual || {}));
    cargarOpcionesEditor(formulario.elements.editorial, opcionesEditoriales, editorialActual, editorialActual, "Sin editorial");
    formulario.elements.autor.required = !edicion.id || Boolean(autorId);
    formulario.elements.genero.required = !edicion.id || Boolean(generoId);
    for (const campo of ["titulo", "isbn", "sinopsis", "portadaUrl", "anio_publicacion", "precio", "stock"]) {
      formulario.elements[campo].value = libroActual?.[campo] ?? "";
    }

    campos.disabled = false;
    edicion.iniciales = Object.fromEntries(new FormData(formulario));
    const faltanOpciones = !edicion.id && (!autores.length || !generos.length);
    let mensaje = "";
    if (faltanOpciones) mensaje = "Debe haber al menos un autor y un género para agregar un libro.";
    else if (editoriales === null) mensaje = "No se pudieron cargar las editoriales.";
    mostrarMensajeEditor(formulario, mensaje, "warning");
  } catch (error) {
    if (edicionLibro === edicion) mostrarMensajeEditor(formulario, error.message, "danger");
  }
}

async function guardarLibro(evento) {
  evento.preventDefault();
  const formulario = evento.currentTarget;
  const campos = formulario.querySelector("fieldset");
  const edicion = edicionLibro;
  if (campos.disabled || !edicion?.iniciales) return;

  const valores = new FormData(formulario);
  const datos = Object.fromEntries(Array.from(valores).filter(([campo, valor]) =>
    !edicion.id || valor !== edicion.iniciales[campo]
  ));
  if (!Object.keys(datos).length) {
    mostrarMensajeEditor(formulario, "No hay cambios para guardar.", "light");
    return;
  }

  for (const campo of ["anio_publicacion", "precio", "stock"]) {
    if (!Object.hasOwn(datos, campo)) continue;
    if (datos[campo] !== "") datos[campo] = Number(datos[campo]);
    else datos[campo] = campo === "stock" ? 0 : null;
  }

  campos.disabled = true;
  mostrarMensajeEditor(formulario, "Guardando libro…", "light");
  try {
    const url = edicion.id ? `${API.Libros}/${encodeURIComponent(edicion.id)}` : API.Libros;
    const respuesta = await solicitar(url, { metodo: edicion.id ? "PATCH" : "POST", datos });
    consultarLibros();
    $("#estadoCatalogo").text(respuesta.mensaje).removeClass("d-none");
    if (edicionLibro === edicion) {
      bootstrap.Modal.getInstance(document.getElementById("modalDetalleLibro")).hide();
    }
  } catch (error) {
    if (edicionLibro !== edicion) return;
    mostrarMensajeEditor(formulario, error.message, "danger");
    campos.disabled = false;
  }
}

async function eliminarLibro(evento) {
  const boton = evento.currentTarget;
  const { id, titulo } = boton.dataset;
  if (librosEnEliminacion.has(id) || !window.confirm(`¿Eliminar «${titulo}» del catálogo de forma permanente?`)) return;

  librosEnEliminacion.add(id);
  $("#errorEliminarLibro, #estadoCatalogo").addClass("d-none");
  boton.disabled = true;
  boton.textContent = "Eliminando…";
  try {
    const respuesta = await solicitar(`${API.Libros}/${encodeURIComponent(id)}`, { metodo: "DELETE" });
    const pagina = new URL(window.location.href);
    if (pagina.searchParams.get("libro") === id) {
      pagina.searchParams.delete("libro");
      window.history.replaceState(window.history.state, "", pagina);
    }
    if (libroDetalle?._id === id) {
      bootstrap.Modal.getInstance(document.getElementById("modalDetalleLibro")).hide();
    }
    consultarLibros();
    $("#estadoCatalogo").text(respuesta.mensaje).removeClass("d-none");
  } catch (error) {
    $("#errorEliminarLibro").text(error.message).removeClass("d-none");
  } finally {
    librosEnEliminacion.delete(id);
    $(`.btn-eliminar-libro[data-id="${CSS.escape(id)}"]`).prop("disabled", false).text("Eliminar libro");
  }
}

// Obtener el nombre de la editorial
function obtenerEditorial(libro) {
  return libro.editorialInfo?.nombre_editorial ||
         libro.editorial ||
         "Editorial no registrada";
}

// Formatear calificación promedio
function formatearCalificacion(promedio) {
  const numero = Number(promedio);
  if (!Number.isFinite(numero) || numero <= 0) {
    return "Sin calificar";
  }
  return numero.toFixed(1);
}

// Formatear precio
function formatearPrecio(precio) {
  if (precio === undefined || precio === null) {
    return "Precio no disponible";
  }

  const numero = Number(precio);

  if (!Number.isFinite(numero)) {
    return "Precio no disponible";
  }

  return `$${numero.toFixed(2)}`;
}

// MÓDULO 05: CATÁLOGO
// MÓDULO 06: BUSCADOR
// MÓDULO 07: FILTROS

export function consultarLibros() {

  const parametros = {};

  const titulo = ($("#inputBuscar").val() || "").trim();
  const genero = $("#filtroGenero").val();
  const autor = $("#filtroAutor").val();

  if (titulo) parametros.titulo = titulo;
  if (genero) parametros.genero = genero;
  if (autor) parametros.autor = autor;

  // Cancelar peticiones anteriores
  if (peticionLibros) {
    peticionLibros.abort();
  }

  $("#contadorLibros").text("Cargando...");

  $("#contenedorCatalogo").html(`
    <div class="col-12 text-center py-5">
      <div class="spinner-border text-primary"
           role="status">
        <span class="visually-hidden">Cargando...</span>
      </div>
      <p class="mt-3 text-secondary">
        Consultando libros...
      </p>
    </div>
  `);

  const solicitud = $.ajax({
    type: "GET",
    url: API.Libros,
    data: parametros,
    dataType: "json",

    success: async function (response) {
      const libros = Array.isArray(response)
        ? response
        : (response.data || []);

      const esAdmin = await permisoAdmin;
      if (peticionLibros === solicitud) renderizarCatalogo(libros, esAdmin);
    },

    error: function (xhr, status, error) {
      if (status === "abort") return;

      console.error("Error al cargar libros:", error);

      $("#contadorLibros").text("Error");

      $("#contenedorCatalogo").html(`
        <div class="col-12">
          <div class="alert alert-danger">
            No se pudieron cargar los libros.
            Verifica que el backend esté activo.
          </div>
        </div>
      `);
    }
  });
  peticionLibros = solicitud;
}

// Cargar los selectores de filtros
function cargarFiltros() {

  poblarSelect(
    API.Generos,
    "#filtroGenero",
    "nombre_genero",
    "Todos los géneros"
  );

  poblarSelect(
    API.Autores,
    "#filtroAutor",
    "nombre_completo",
    "Todos los autores"
  );
}

function poblarSelect(url, selector, campo, textoInicial) {

  const select = $(selector);

  select.prop("disabled", true);

  $.ajax({
    type: "GET",
    url: url,
    dataType: "json",

    success: function (response) {

      const items = Array.isArray(response)
        ? response
        : (response.data || []);

      select.empty();

      select.append(
        new Option(textoInicial, "")
      );

      items.forEach(function (item) {

        const nombre = item[campo] || item.nombre;

        if (item._id && nombre) {
          select.append(
            new Option(nombre, item._id)
          );
        }

      });

      select.prop("disabled", false);
    },

    error: function (xhr) {
      console.error("Error al cargar filtros:", xhr.status);

      select.empty();
      select.append(
        new Option("No se pudo cargar", "")
      );
    }
  });
}

// Mostrar tarjetas
function renderizarCatalogo(libros, esAdmin) {

  const contenedor = $("#contenedorCatalogo");

  contenedor.empty();

  $("#contadorLibros").text(
    `${libros.length} ${libros.length === 1 ? "libro" : "libros"}`
  );

  // Sin resultados
  if (!libros.length) {

    contenedor.html(`
      <div class="col-12">
        <div class="alert alert-info text-center py-4">
          <h5>No se encontraron libros</h5>
          <p class="mb-0">
            Intenta con otro título o limpia los filtros.
          </p>
        </div>
      </div>
    `);

    return;
  }

  libros.forEach(function (libro) {

    const titulo = escaparHTML(libro.titulo || "Sin título");
    const autor = escaparHTML(obtenerAutor(libro));
    const genero = escaparHTML(obtenerGenero(libro));
    const editorial = escaparHTML(obtenerEditorial(libro));
    const portada = escaparHTML(obtenerPortada(libro));
    const precio = escaparHTML(formatearPrecio(libro.precio));

    const calificacion = escaparHTML(
      formatearCalificacion(libro.calificacion_promedio)
    );

    const id = escaparHTML(libro._id);
    const eliminando = librosEnEliminacion.has(libro._id);

    const tarjeta = `
      <div class="col-sm-6 col-md-4 col-lg-3">

        <article class="card h-100 shadow-sm tarjeta-libro">

          <div class="contenedor-portada position-relative">
            <img
              src="${portada}"
              class="portada-libro"
              alt="Portada de ${titulo}"
              loading="lazy"
            />
            ${esAdmin ? `
              <button type="button" class="btn btn-light border shadow-sm position-absolute top-0 end-0 m-2 p-2 d-inline-flex btn-editar-libro"
                data-id="${id}" aria-label="Editar libro «${titulo}»" title="Editar libro">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75"
                  stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M4 16 16 4l4 4L8 20l-5 1 1-5ZM14 6l4 4" />
                </svg>
              </button>` : ""}
          </div>

          <div class="card-body d-flex flex-column">

            <span class="badge bg-primary-subtle
                         text-primary-emphasis
                         mb-2 align-self-start">
              ${genero}
            </span>

            <h5 class="card-title">
              ${titulo}
            </h5>

            <p class="text-secondary mb-1">
              ${autor}
            </p>

            <p class="small text-secondary mb-2">
              ${editorial}
            </p>

            <p class="text-warning mb-2" data-promedio-libro="${id}">
              ★ ${calificacion}
            </p>

            <h5 class="text-success mb-3">
              ${precio}
            </h5>

            <button
              type="button"
              class="btn btn-primary mt-auto btn-detalle-libro"
              data-id="${id}"
            >
              Ver detalle
            </button>
            ${esAdmin ? `
              <button type="button" class="btn btn-outline-danger mt-2 btn-eliminar-libro"
                data-id="${id}" data-titulo="${titulo}" aria-label="Eliminar libro «${titulo}»" ${eliminando ? "disabled" : ""}>
                ${eliminando ? "Eliminando…" : "Eliminar libro"}
              </button>` : ""}

          </div>
        </article>

      </div>
    `;

    contenedor.append(tarjeta);
  });

  configurarPortadas(contenedor[0]);
}

// MÓDULO 08: DETALLE DEL LIBRO

function verDetalleLibro(id) {

  if (peticionDetalle) {
    peticionDetalle.abort();
  }

  const modal = bootstrap.Modal.getOrCreateInstance(
    document.getElementById("modalDetalleLibro")
  );

  edicionLibro = null;
  libroDetalle = null;
  $("#formLibro, #btnEditarLibro").addClass("d-none");
  $("#cuerpoModalDetalle").removeClass("d-none");
  $("#tituloModalDetalle").text("Detalle del libro");

  $("#cuerpoModalDetalle").html(`
    <div class="text-center py-5">
      <div class="spinner-border text-primary"
           role="status">
        <span class="visually-hidden">Cargando...</span>
      </div>
      <p class="mt-3">Cargando información...</p>
    </div>
  `);

  modal.show();

  const solicitud = $.ajax({

    type: "GET",
    url: `${API.Libros}/${encodeURIComponent(id)}`,
    dataType: "json",

    success: async function (response) {
      const libro = response.data || response;
      const esAdmin = await permisoAdmin;
      if (peticionDetalle === solicitud) mostrarModalDetalle(libro, esAdmin);
    },

    error: function (xhr, status) {
      if (status === "abort") return;

      const mensaje = xhr.status === 404
        ? "El libro solicitado no existe."
        : "No se pudo cargar el detalle del libro.";

      $("#cuerpoModalDetalle").html(`
        <div class="alert alert-danger">
          ${mensaje}
        </div>
      `);
    }

  });
  peticionDetalle = solicitud;
}

// Mostrar información del libro
function mostrarModalDetalle(libro, esAdmin) {
  libroDetalle = libro;
  $("#btnEditarLibro").toggleClass("d-none", !esAdmin);

  const titulo = escaparHTML(libro.titulo || "Sin título");
  const autor = escaparHTML(obtenerAutor(libro));
  const genero = escaparHTML(obtenerGenero(libro));
  const editorial = escaparHTML(obtenerEditorial(libro));
  const portada = escaparHTML(obtenerPortada(libro));

  const isbn = escaparHTML(
    libro.isbn || "No especificado"
  );

  const anio = escaparHTML(
    libro.anio_publicacion || "No especificado"
  );

  const precio = escaparHTML(
    formatearPrecio(libro.precio)
  );

  const calificacion = escaparHTML(
    formatearCalificacion(libro.calificacion_promedio)
  );

  const sinopsis = escaparHTML(
    libro.sinopsis || "Sin sinopsis disponible."
  );

  $("#tituloModalDetalle").text(
    libro.titulo || "Sin título"
  );

  $("#cuerpoModalDetalle").html(`

    <div class="row g-4">

      <div class="col-md-4 text-center">

        <img
          src="${portada}"
          class="img-fluid rounded shadow portada-libro portada-detalle"
          alt="Portada de ${titulo}"
        />

      </div>

      <div class="col-md-8">

        <h3>${titulo}</h3>

        <h5 class="text-secondary mb-3">
          ${autor}
        </h5>

        <p>
          <span class="badge bg-primary">
            ${genero}
          </span>
        </p>

        <p class="mb-2">
          <strong>Editorial:</strong> ${editorial}
        </p>

        <p class="mb-2">
          <strong>ISBN:</strong> ${isbn}
        </p>

        <p class="mb-2">
          <strong>Año de publicación:</strong> ${anio}
        </p>

        <p class="mb-2">
          <strong>Precio:</strong> ${precio}
        </p>

        ${esAdmin ? "" : `<p class="mb-3">
          <strong>Calificación promedio:</strong>
          <span class="text-warning" id="promedioDetalleLibro">
            ★ ${calificacion}
          </span>
        </p>`}

        <hr>

        <h5>Sinopsis</h5>

        <p>${sinopsis}</p>

        ${esAdmin ? "" : '<div id="accionesLectura"></div><div id="accionesListas" class="mt-4"></div>'}

      </div>

    </div>

    <!-- Espacio reservado para Persona 4 -->
    <section id="seccionResenas"
             data-libro-id="${escaparHTML(libro._id)}">
    </section>

  `);

  configurarPortadas("#cuerpoModalDetalle");
  if (!esAdmin) {
    mostrarAccionesLectura(document.getElementById("accionesLectura"), libro._id);
    mostrarAccionesListas(document.getElementById("accionesListas"), libro._id);
  }
  mostrarSeccionResenas(document.getElementById("seccionResenas"), libro._id, {
    soloLectura: esAdmin,
    alActualizarPromedio(nuevoPromedio) {
      const texto = `★ ${formatearCalificacion(nuevoPromedio)}`;
      const elDetalle = document.getElementById("promedioDetalleLibro");
      if (elDetalle) elDetalle.textContent = texto;
      document
        .querySelectorAll(`[data-promedio-libro="${CSS.escape(String(libro._id))}"]`)
        .forEach((el) => {
          el.textContent = texto;
        });
    }
  });
}
