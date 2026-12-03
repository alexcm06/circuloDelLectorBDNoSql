import { API } from "./confi.js";
import { solicitar } from "./http.js";
import { escaparHTML, obtenerAutor, obtenerGenero, obtenerPortada, configurarPortadas } from "./libros.js";

function formatearCalificacion(promedio) {
  const numero = Number(promedio);
  if (!Number.isFinite(numero) || numero <= 0) return "Sin calificar";
  return numero.toFixed(1);
}

function descripcionOrigen({ origen, sesion_activa: sesionActiva, generos = [] }) {
  if (origen === "preferencias") {
    const badges = generos
      .map((nombre) => `<span class="badge bg-primary-subtle text-primary-emphasis me-1">${escaparHTML(nombre)}</span>`)
      .join("");
    return `
      <span>Basado en tus géneros favoritos: ${badges}</span>
      <a href="perfil.html" class="ms-2 small">Cambiar preferencias</a>
    `;
  }

  if (origen === "catalogo_sin_coincidencias") {
    const nombres = generos.map(escaparHTML).join(", ");
    return `
      <span>Aún no hay libros de tus géneros favoritos (${nombres}). Te mostramos títulos destacados del catálogo.</span>
      <a href="perfil.html" class="ms-2 small">Ajustar preferencias</a>
    `;
  }

  if (sesionActiva) {
    return `
      <span>Aún no has seleccionado géneros favoritos. Te mostramos títulos destacados del catálogo.</span>
      <a href="perfil.html" class="ms-2 small">Elegir géneros favoritos</a>
    `;
  }

  return `
    <span><a href="index.html?sesion=1">Inicia sesión</a> y elige tus géneros favoritos para recibir sugerencias personalizadas.</span>
  `;
}

// Módulo 16: Recomendaciones en el catálogo basadas en los géneros favoritos del perfil.
export async function cargarRecomendaciones(contenedor, { alAbrirDetalle = () => {}, limite = 4 } = {}) {
  if (!contenedor) return;

  contenedor.innerHTML = `
    <div class="card shadow-sm border-0 bg-body-tertiary">
      <div class="card-body py-3 text-body-secondary small">
        Cargando recomendaciones...
      </div>
    </div>
  `;

  try {
    const respuesta = await solicitar(`${API.Recomendaciones}?limite=${encodeURIComponent(limite)}`);
    const libros = Array.isArray(respuesta.libros) ? respuesta.libros : [];

    if (!libros.length) {
      contenedor.replaceChildren();
      return;
    }

    const titulo = respuesta.origen === "preferencias"
      ? "Recomendados para ti"
      : "Lecturas recomendadas";

    contenedor.innerHTML = `
      <div class="card shadow-sm seccion-recomendaciones">
        <div class="card-body">
          <div class="mb-3">
            <h2 id="tituloRecomendaciones" class="h4 mb-1">${titulo}</h2>
            <p class="text-body-secondary mb-0 small">${descripcionOrigen(respuesta)}</p>
          </div>
          <div class="row g-3" data-grid-recomendaciones></div>
        </div>
      </div>
    `;

    const grid = contenedor.querySelector("[data-grid-recomendaciones]");

    for (const libro of libros) {
      const id = escaparHTML(libro._id);
      const tituloLibro = escaparHTML(libro.titulo || "Sin título");
      const autor = escaparHTML(obtenerAutor(libro));
      const genero = escaparHTML(obtenerGenero(libro));
      const portada = escaparHTML(obtenerPortada(libro));
      const calificacion = escaparHTML(formatearCalificacion(libro.calificacion_promedio));

      const columna = document.createElement("div");
      columna.className = "col-sm-6 col-md-4 col-lg-3";
      columna.innerHTML = `
        <article class="card h-100 shadow-sm tarjeta-libro tarjeta-recomendado">
          <div class="contenedor-portada contenedor-portada-compacta">
            <img
              src="${portada}"
              class="portada-libro"
              alt="Portada de ${tituloLibro}"
              loading="lazy"
            />
          </div>
          <div class="card-body d-flex flex-column">
            <span class="badge bg-primary-subtle text-primary-emphasis mb-2 align-self-start">${genero}</span>
            <h3 class="card-title h6 mb-1">${tituloLibro}</h3>
            <p class="text-secondary small mb-2">${autor}</p>
            <p class="text-warning small mb-3" data-promedio-libro="${id}">★ ${calificacion}</p>
            <button
              type="button"
              class="btn btn-sm btn-outline-primary mt-auto btn-detalle-recomendado"
              data-id="${id}"
            >Ver detalle</button>
          </div>
        </article>
      `;

      columna.querySelector(".btn-detalle-recomendado").addEventListener("click", () => {
        alAbrirDetalle(libro._id);
      });

      grid.append(columna);
    }

    configurarPortadas(grid);
  } catch (error) {
    console.error("Error al cargar recomendaciones:", error);
    contenedor.replaceChildren();
  }
}
