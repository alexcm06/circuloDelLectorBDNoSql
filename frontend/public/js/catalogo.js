
import { API } from "./confi.js";

let peticionLibros = null;
let peticionDetalle = null;
let temporizadorBusqueda;

// Imagen alternativa para libros sin portada
const PORTADA_DEFAULT =
  "data:image/svg+xml;charset=UTF-8," +
  encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg"
         width="240" height="320">
      <rect width="100%" height="100%" fill="#e9ecef"/>
      <text x="50%" y="45%" text-anchor="middle"
            font-size="48">📚</text>
      <text x="50%" y="60%" text-anchor="middle"
            font-size="16" fill="#6c757d">
        Sin portada
      </text>
    </svg>
  `);

// Inicialización
$(document).ready(function () {

  cargarFiltros();
  consultarLibros();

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

// Escapar datos antes de insertarlos en HTML
function escaparHTML(valor) {
  return String(valor ?? "").replace(
    /[&<>"']/g,
    caracter => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    })[caracter]
  );
}

// Obtener el nombre de un autor
function obtenerAutor(libro) {
  return libro.autor?.nombre_completo ||
         libro.autor?.nombre ||
         "Autor no registrado";
}

// Obtener el nombre del género
function obtenerGenero(libro) {
  return libro.genero?.nombre_genero ||
         libro.genero?.nombre ||
         "Género no registrado";
}

// Obtener el nombre de la editorial
function obtenerEditorial(libro) {
  return libro.editorialInfo?.nombre_editorial ||
         libro.editorial ||
         "Editorial no registrada";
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

// Obtener portada
function obtenerPortada(libro) {
  const url = libro.portadaUrl;

  if (typeof url === "string" && url.trim()) {
    try {
      const direccion = new URL(url);

      if (["http:", "https:"].includes(direccion.protocol)) {
        return direccion.href;
      }
    } catch {
      // URL inválida: utilizar imagen alternativa
    }
  }

  return PORTADA_DEFAULT;
}

// Evitar imágenes rotas
function configurarPortadas(contenedor) {
  $(contenedor).find("img.portada-libro").each(function () {
    const imagen = this;

    const usarAlternativa = function () {
      imagen.src = PORTADA_DEFAULT;
    };

    $(imagen).one("error", usarAlternativa);

    if (imagen.complete && imagen.naturalWidth === 0) {
      usarAlternativa();
    }
  });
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

  peticionLibros = $.ajax({
    type: "GET",
    url: API.Libros,
    data: parametros,
    dataType: "json",

    success: function (response) {
      const libros = Array.isArray(response)
        ? response
        : (response.data || []);

      renderizarCatalogo(libros);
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
function renderizarCatalogo(libros) {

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
      libro.calificacion_promedio ?? "Sin calificar"
    );

    const id = escaparHTML(libro._id);

    const tarjeta = `
      <div class="col-sm-6 col-md-4 col-lg-3">

        <article class="card h-100 shadow-sm tarjeta-libro">

          <div class="contenedor-portada">
            <img
              src="${portada}"
              class="portada-libro"
              alt="Portada de ${titulo}"
              loading="lazy"
            />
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

            <p class="text-warning mb-2">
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

          </div>
        </article>

      </div>
    `;

    contenedor.append(tarjeta);
  });

  configurarPortadas(contenedor);
}

// MÓDULO 08: DETALLE DEL LIBRO

function verDetalleLibro(id) {

  if (peticionDetalle) {
    peticionDetalle.abort();
  }

  const modal = bootstrap.Modal.getOrCreateInstance(
    document.getElementById("modalDetalleLibro")
  );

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

  peticionDetalle = $.ajax({

    type: "GET",
    url: `${API.Libros}/${encodeURIComponent(id)}`,
    dataType: "json",

    success: function (response) {
      const libro = response.data || response;
      mostrarModalDetalle(libro);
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
}

// Mostrar información del libro
function mostrarModalDetalle(libro) {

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
    libro.calificacion_promedio ?? "Sin calificar"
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

        <p class="mb-3">
          <strong>Calificación promedio:</strong>
          <span class="text-warning">
            ★ ${calificacion}
          </span>
        </p>

        <hr>

        <h5>Sinopsis</h5>

        <p>${sinopsis}</p>

        <!-- Espacio reservado para Persona 3 -->
        <div id="accionesLectura"
             data-libro-id="${escaparHTML(libro._id)}">
        </div>

      </div>

    </div>

    <!-- Espacio reservado para Persona 4 -->
    <section id="seccionResenas"
             data-libro-id="${escaparHTML(libro._id)}">
    </section>

  `);

  configurarPortadas("#cuerpoModalDetalle");
}
