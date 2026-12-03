import { API } from "./confi.js";
import { solicitar } from "./http.js";
import { escaparHTML, obtenerAutor, obtenerGenero, obtenerPortada, configurarPortadas } from "./libros.js";

function formatearCalificacion(promedio) {
  const numero = Number(promedio);
  if (!Number.isFinite(numero) || numero <= 0) return "Sin calificar";
  return numero.toFixed(1);
}

function descripcionOrigen({ origen, sesion_activa: sesionActiva, generos = [] }) {
  if (origen === "catalogo_admin") return "Títulos destacados del catálogo.";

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

  return "Inicia sesión y elige tus géneros favoritos para recibir sugerencias personalizadas.";
}

async function cargarRecomendaciones() {
  const contenedor = document.getElementById("contenidoRecomendaciones");
  const titulo = document.getElementById("tituloRecomendaciones");
  const enlaceAcceso = document.getElementById("enlaceIniciarSesion");
  contenedor.innerHTML = '<p class="text-body-secondary mb-0" role="status">Cargando recomendaciones…</p>';

  try {
    const respuesta = await solicitar(API.Recomendaciones);
    if (respuesta.sesion_activa) {
      enlaceAcceso.classList.add("d-none");
      if (respuesta.origen !== "catalogo_admin") titulo.textContent = "Recomendados para ti";
    }

    const libros = Array.isArray(respuesta.libros) ? respuesta.libros : [];
    if (!libros.length) {
      contenedor.innerHTML = '<p class="text-body-secondary mb-0" role="status">Por ahora no hay libros recomendados.</p>';
      return;
    }

    contenedor.innerHTML = `
      <p class="text-body-secondary small">${descripcionOrigen(respuesta)}</p>
      <div class="row g-3" data-grid-recomendaciones></div>
    `;

    const grid = contenedor.querySelector("[data-grid-recomendaciones]");

    for (const libro of libros) {
      const id = encodeURIComponent(libro._id);
      const tituloLibro = escaparHTML(libro.titulo || "Sin título");
      const autor = escaparHTML(obtenerAutor(libro));
      const genero = escaparHTML(obtenerGenero(libro));
      const portada = escaparHTML(obtenerPortada(libro));
      const calificacion = escaparHTML(formatearCalificacion(libro.calificacion_promedio));

      const columna = document.createElement("div");
      columna.className = "col-sm-6 col-md-4 col-lg-3";
      columna.innerHTML = `
        <article class="card h-100 shadow-sm tarjeta-libro">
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
            <p class="text-warning small mb-3">★ ${calificacion}</p>
            <a class="btn btn-sm btn-outline-primary mt-auto" href="catalogo.html?libro=${id}">Ver detalle</a>
          </div>
        </article>
      `;

      grid.append(columna);
    }

    configurarPortadas(grid);
  } catch (error) {
    console.error("Error al cargar recomendaciones:", error);
    contenedor.innerHTML = '<p class="text-body-secondary mb-0" role="status">No se pudieron cargar las recomendaciones.</p>';
  }
}

cargarRecomendaciones();
