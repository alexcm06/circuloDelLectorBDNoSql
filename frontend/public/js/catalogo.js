import { API } from "./confi.js";

let todosLosLibros = [];

$(document).ready(function () {
  cargarFiltros();
  consultarLibros();

  $("#inputBuscar").on("input", aplicarFiltros);
  $("#filtroGenero, #filtroAutor").on("change", aplicarFiltros);

  $("#btnLimpiarFiltros").on("click", function () {
    $("#inputBuscar").val("");
    $("#filtroGenero").val("");
    $("#filtroAutor").val("");
    aplicarFiltros();
  });
});

function extraerTextoVisible(obj, fallback = "") {
  if (!obj) return fallback;
  if (typeof obj === "string") return obj;
  return (
    obj.nombre_completo ||
    obj.nombre_autor ||
    obj.nombre_genero ||
    obj.nombre_editorial ||
    obj.nombre ||
    obj.autor ||
    obj.descripcion ||
    obj.titulo ||
    obj.name ||
    obj.alias ||
    fallback
  );
}

function obtenerNombreReferencia(campo, fallback = "No especificado") {
  const texto = extraerTextoVisible(campo, "");
  if (texto) return texto;
  if (campo && typeof campo === "object" && campo._id) return campo._id;
  return fallback;
}

function obtenerIdReferencia(campo) {
  if (!campo) return "";
  if (typeof campo === "string") return campo;
  return campo._id || "";
}

export function consultarLibros() {
  $.ajax({
    type: "GET",
    url: API.Libros,
    dataType: "json",
    success: function (response) {
      todosLosLibros = Array.isArray(response) ? response : (response.data || []);
      cargarEditorialesDesdeLibros(todosLosLibros);
      aplicarFiltros();
    },
    error: function (xhr, status, error) {
      console.error("Error al cargar libros:", xhr.status, status, error, xhr.responseText);
      $("#contenedorCatalogo").html(`
        <div class="col-12">
          <div class="alert alert-danger">
            No se pudieron cargar los libros desde la API. Verifica que el backend esté activo.
          </div>
        </div>
      `);
    }
  });
}

function cargarEditorialesDesdeLibros(libros) {
  const selectEditorial = $("#filtroGenero");
  if (!selectEditorial.length) return;

  const actuales = new Set();
  selectEditorial.find("option").each(function () {
    const val = $(this).val();
    if (val) actuales.add(val);
  });

  libros.forEach((libro) => {
    const ed = extraerTextoVisible(libro.editorial, "");
    if (ed && !actuales.has(ed)) {
      actuales.add(ed);
      selectEditorial.append(`<option value="${ed}">${ed}</option>`);
    }
  });
}

function poblarSelect(url, selector) {
  if (!url) return;

  $.ajax({
    type: "GET",
    url: url,
    dataType: "json",
    success: function (response) {
      const items = Array.isArray(response)
        ? response
        : (response.data || response.autores || response.generos || []);
      const select = $(selector);

      items.forEach((item) => {
        const texto = extraerTextoVisible(item, "");
        const valor = item._id || texto;
        if (texto && valor && !select.find(`option[value="${valor}"]`).length) {
          select.append(`<option value="${valor}">${texto}</option>`);
        }
      });
    },
    error: function (xhr) {
      console.warn(`No se pudo cargar ${url}:`, xhr.status);
    }
  });
}

function cargarFiltros() {
  poblarSelect(API.Generos, "#filtroGenero");
  poblarSelect(API.Autores, "#filtroAutor");
}

function aplicarFiltros() {
  const textoBusqueda = ($("#inputBuscar").val() || "").trim().toLowerCase();
  const generoOEditorial = $("#filtroGenero").val() || "";
  const autorSeleccionado = $("#filtroAutor").val() || "";

  const filtrados = todosLosLibros.filter((libro) => {
    const titulo = (libro.titulo || "").toLowerCase();
    const editorial = extraerTextoVisible(libro.editorial, "").toLowerCase();
    const isbn = (libro.isbn || "").toString().toLowerCase();
    const nombreAutor = extraerTextoVisible(libro.autor, "").toLowerCase();
    const idAutor = obtenerIdReferencia(libro.autor);
    const nombreGenero = extraerTextoVisible(libro.genero, "").toLowerCase();
    const idGenero = obtenerIdReferencia(libro.genero);

    const coincideBusqueda =
      !textoBusqueda ||
      titulo.includes(textoBusqueda) ||
      editorial.includes(textoBusqueda) ||
      isbn.includes(textoBusqueda) ||
      nombreAutor.includes(textoBusqueda);

    const coincideFiltro2 =
      !generoOEditorial ||
      idGenero === generoOEditorial ||
      nombreGenero === generoOEditorial.toLowerCase() ||
      editorial === generoOEditorial.toLowerCase();

    const coincideAutor =
      !autorSeleccionado ||
      idAutor === autorSeleccionado ||
      nombreAutor === autorSeleccionado.toLowerCase();

    return coincideBusqueda && coincideFiltro2 && coincideAutor;
  });

  renderizarCatalogo(filtrados);
}

function renderizarCatalogo(libros) {
  const contenedor = $("#contenedorCatalogo");
  contenedor.empty();
  $("#contadorLibros").text(`${libros.length} ${libros.length === 1 ? "libro" : "libros"}`);

  if (!libros.length) {
    contenedor.html(`
      <div class="col-12">
        <div class="alert alert-info">
          No se encontraron libros con los criterios seleccionados.
        </div>
      </div>
    `);
    return;
  }

  libros.forEach((libro) => {
    const titulo = libro.titulo || "Sin título";
    const editorial = obtenerNombreReferencia(libro.editorial, "Editorial no especificada");
    const precio = libro.precio !== undefined && libro.precio !== null ? `$${libro.precio}` : "";
    const stock = libro.stock !== undefined && libro.stock !== null ? `Stock: ${libro.stock}` : "";

    const tarjeta = `
      <div class="col-sm-6 col-md-4 col-lg-3">
        <div class="card h-100 shadow-sm">
          <div class="card-body d-flex flex-column">
            <span class="badge bg-primary-subtle text-primary-emphasis mb-2 align-self-start">${editorial}</span>
            <h5 class="card-title">${titulo}</h5>
            <p class="card-text text-body-secondary mb-1">${precio}</p>
            <p class="card-text small text-body-secondary mb-3">${stock}</p>
            <button
              type="button"
              class="btn btn-primary mt-auto"
              onclick="verDetalleLibro('${libro._id}')"
            >
              Ver detalle
            </button>
          </div>
        </div>
      </div>
    `;

    contenedor.append(tarjeta);
  });
}

window.verDetalleLibro = function (id) {
  $.ajax({
    type: "GET",
    url: `${API.Libros}/${id}`,
    dataType: "json",
    success: function (response) {
      const libro = response && response.data ? response.data : response;
      mostrarModalDetalle(libro);
    },
    error: function (xhr, status, error) {
      console.error("Error al obtener detalle:", xhr.status, status, error, xhr.responseText);
      alert("No se pudo cargar el detalle del libro.");
    }
  });
};

function mostrarModalDetalle(libro) {
  const titulo = libro.titulo || "Sin título";
  const editorial = obtenerNombreReferencia(libro.editorial, "No especificada");
  const isbn = libro.isbn || "No especificado";
  const anio = libro.anio_publicacion || "No especificado";
  const precio = libro.precio !== undefined && libro.precio !== null ? libro.precio : "No especificado";
  const stock = libro.stock !== undefined && libro.stock !== null ? libro.stock : "No especificado";
  const calificacion =
    libro.calificacion_promedio !== undefined && libro.calificacion_promedio !== null
      ? libro.calificacion_promedio
      : "No especificada";
  const sinopsis = libro.sinopsis || "Sin sinopsis disponible.";

  $("#tituloModalDetalle").text(titulo);
  $("#cuerpoModalDetalle").html(`
    <p class="mb-1"><strong>Editorial:</strong> ${editorial}</p>
    <p class="mb-1"><strong>ISBN:</strong> ${isbn}</p>
    <p class="mb-1"><strong>Año de publicación:</strong> ${anio}</p>
    <p class="mb-1"><strong>Precio:</strong> ${precio}</p>
    <p class="mb-1"><strong>Stock:</strong> ${stock}</p>
    <p class="mb-3"><strong>Calificación promedio:</strong> ${calificacion}</p>
    <p class="mb-0"><strong>Sinopsis:</strong><br>${sinopsis}</p>
  `);

  const modal = bootstrap.Modal.getOrCreateInstance($("#modalDetalleLibro")[0]);
  modal.show();
}