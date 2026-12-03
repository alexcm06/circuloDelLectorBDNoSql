import { API } from "./confi.js";
import { solicitar } from "./http.js";
import { escaparHTML } from "./libros.js";

const MAX_CARACTERES_RESENA = 2000;

const formateadorFecha = new Intl.DateTimeFormat("es", {
  day: "numeric",
  month: "short",
  year: "numeric"
});

function formatearFecha(fechaISO) {
  if (!fechaISO) return "";
  const fecha = new Date(fechaISO);
  if (Number.isNaN(fecha.getTime())) return "";
  return formateadorFecha.format(fecha);
}

function mostrarMensaje(elemento, texto, tipo = "danger") {
  elemento.className = `alert alert-${tipo} mt-3 mb-0`;
  elemento.textContent = texto;
}

function ocultarMensaje(elemento) {
  elemento.className = "alert d-none mt-3 mb-0";
  elemento.textContent = "";
}

function textoPromedio(promedio, total) {
  if (!total) return "Sin calificaciones aún";
  const valor = Number(promedio).toFixed(1);
  return `${valor} / 5 (${total} ${total === 1 ? "calificación" : "calificaciones"})`;
}

function renderizarEstrellasVisuales(promedio) {
  const redondeado = Math.round(Number(promedio) || 0);
  let html = "";
  for (let i = 1; i <= 5; i += 1) {
    html += i <= redondeado ? "★" : "☆";
  }
  return html;
}

// Módulos 13, 14 y 15: Calificaciones, Reseñas propias y Opiniones de lectores.
export async function mostrarSeccionResenas(contenedor, libroId, { alActualizarPromedio = () => {}, soloLectura = false } = {}) {
  if (!contenedor || !libroId) return;

  contenedor.classList.add("mt-4", "pt-4", "border-top");
  contenedor.innerHTML = `
    <div class="text-center py-3 text-body-secondary">
      <div class="spinner-border spinner-border-sm text-primary me-2" role="status">
        <span class="visually-hidden">Cargando...</span>
      </div>
      Cargando calificaciones y opiniones…
    </div>
  `;

  try {
    const [infoCalificacion, listaResenas] = await Promise.all([
      solicitar(`${API.Calificaciones}/${encodeURIComponent(libroId)}`),
      solicitar(`${API.Resenas}?libro_id=${encodeURIComponent(libroId)}`)
    ]);

    // Evita pintar resultados si el usuario ya abrió otro libro en el modal.
    if (contenedor.dataset.libroId !== String(libroId)) return;

    let calificacionActual = infoCalificacion.mi_calificacion;
    let promedioActual = infoCalificacion.promedio;
    let totalCalificaciones = infoCalificacion.total;
    let sesionActiva = Boolean(infoCalificacion.sesion_activa);
    let resenas = Array.isArray(listaResenas) ? listaResenas : [];
    let guardandoCalificacion = false;

    contenedor.innerHTML = `
      <div class="bloque-calificacion card bg-body-tertiary border-0 mb-4">
        <div class="card-body">
          <div class="d-flex flex-wrap justify-content-between align-items-center gap-3">
            <div>
              <h5 class="mb-1">${soloLectura ? "Calificaciones de lectores" : "Calificación del libro"}</h5>
              <p class="mb-0" data-resumen-calificacion>
                <span class="text-warning fs-5 me-1" aria-hidden="true" data-estrellas-promedio></span>
                <span class="fw-semibold" data-texto-promedio></span>
              </p>
            </div>
            ${soloLectura ? "" : "<div data-bloque-votar></div>"}
          </div>
          ${soloLectura ? "" : '<div class="alert d-none mt-3 mb-0" data-mensaje-calificacion role="status"></div>'}
        </div>
      </div>

      ${soloLectura ? "" : '<div class="mb-4" data-bloque-nueva-resena></div>'}

      <div>
        <div class="d-flex justify-content-between align-items-center mb-3">
          <h5 class="mb-0">Opiniones de lectores</h5>
          <span class="badge bg-secondary" data-contador-resenas>0</span>
        </div>
        <div class="alert d-none mb-3" data-mensaje-lista role="status"></div>
        <div data-lista-resenas></div>
      </div>
    `;

    const elEstrellasPromedio = contenedor.querySelector("[data-estrellas-promedio]");
    const elTextoPromedio = contenedor.querySelector("[data-texto-promedio]");

    function actualizarResumenCalificacion() {
      elEstrellasPromedio.textContent = renderizarEstrellasVisuales(promedioActual);
      elTextoPromedio.textContent = textoPromedio(promedioActual, totalCalificaciones);
      alActualizarPromedio(promedioActual, totalCalificaciones);
    }
    actualizarResumenCalificacion();

    const bloqueVotar = contenedor.querySelector("[data-bloque-votar]");
    const avisoCalificacion = contenedor.querySelector("[data-mensaje-calificacion]");
    const bloqueNuevaResena = contenedor.querySelector("[data-bloque-nueva-resena]");
    const contadorResenas = contenedor.querySelector("[data-contador-resenas]");
    const avisoLista = contenedor.querySelector("[data-mensaje-lista]");
    const listaContenedor = contenedor.querySelector("[data-lista-resenas]");

    function pintarSelectorEstrellas() {
      if (!sesionActiva) {
        bloqueVotar.innerHTML = `
          <div class="small text-body-secondary">
            <a href="login.html?sesion=1">Inicia sesión</a> para calificar de 1 a 5 estrellas.
          </div>
        `;
        return;
      }

      bloqueVotar.innerHTML = `
        <div class="text-md-end">
          <div class="small text-body-secondary mb-1" data-etiqueta-voto>
            ${calificacionActual ? `Tu calificación: ${calificacionActual} ${calificacionActual === 1 ? "estrella" : "estrellas"}` : "Califica este libro:"}
          </div>
          <div class="estrellas-selector" role="group" aria-label="Calificar libro de 1 a 5 estrellas">
            ${[1, 2, 3, 4, 5].map((valor) => `
              <button
                type="button"
                class="btn-estrella ${calificacionActual >= valor ? "activa" : ""}"
                data-valor="${valor}"
                aria-label="Calificar con ${valor} ${valor === 1 ? "estrella" : "estrellas"}"
                aria-pressed="${calificacionActual === valor ? "true" : "false"}"
              >★</button>
            `).join("")}
          </div>
        </div>
      `;

      const botones = bloqueVotar.querySelectorAll(".btn-estrella");

      function resaltarHasta(limite) {
        botones.forEach((btn) => {
          const val = Number(btn.dataset.valor);
          btn.classList.toggle("activa", val <= limite);
        });
      }

      botones.forEach((btn) => {
        const valor = Number(btn.dataset.valor);

        btn.addEventListener("mouseenter", () => {
          if (!guardandoCalificacion) resaltarHasta(valor);
        });
        btn.addEventListener("focus", () => {
          if (!guardandoCalificacion) resaltarHasta(valor);
        });
        btn.addEventListener("click", async () => {
          if (guardandoCalificacion) return;
          guardandoCalificacion = true;
          ocultarMensaje(avisoCalificacion);
          botones.forEach((b) => { b.disabled = true; });

          try {
            const respuesta = await solicitar(`${API.Calificaciones}/${encodeURIComponent(libroId)}`, {
              metodo: "PUT",
              datos: { puntuacion: valor }
            });
            calificacionActual = respuesta.data.mi_calificacion;
            promedioActual = respuesta.data.promedio;
            totalCalificaciones = respuesta.data.total;
            actualizarResumenCalificacion();
            pintarSelectorEstrellas();
            mostrarMensaje(avisoCalificacion, respuesta.mensaje, "success");
          } catch (error) {
            if (error.estado === 401) {
              sesionActiva = false;
              pintarSelectorEstrellas();
              pintarFormularioNuevaResena();
              mostrarMensaje(avisoCalificacion, "Tu sesión expiró. Inicia sesión para calificar.", "info");
            } else {
              mostrarMensaje(avisoCalificacion, error.message, "danger");
              botones.forEach((b) => { b.disabled = false; });
            }
          } finally {
            guardandoCalificacion = false;
          }
        });
      });

      const grupo = bloqueVotar.querySelector(".estrellas-selector");
      grupo.addEventListener("mouseleave", () => resaltarHasta(calificacionActual || 0));
      grupo.addEventListener("focusout", (evento) => {
        if (!grupo.contains(evento.relatedTarget)) {
          resaltarHasta(calificacionActual || 0);
        }
      });
    }

    function pintarFormularioNuevaResena() {
      if (!sesionActiva) {
        bloqueNuevaResena.innerHTML = `
          <div class="alert alert-info mb-0">
            <a class="alert-link" href="login.html?sesion=1">Inicia sesión</a> para escribir, editar o eliminar tus reseñas.
          </div>
        `;
        return;
      }

      const idCampo = `textoResena-${escaparHTML(libroId)}`;
      bloqueNuevaResena.innerHTML = `
        <form data-form-resena method="post">
          <fieldset>
            <div class="d-flex justify-content-between align-items-baseline mb-1">
              <label class="form-label fw-semibold mb-0" for="${idCampo}">Escribe tu reseña</label>
              <small class="text-body-secondary" data-contador-chars>0 / ${MAX_CARACTERES_RESENA}</small>
            </div>
            <textarea
              class="form-control mb-2"
              id="${idCampo}"
              name="texto"
              rows="3"
              maxlength="${MAX_CARACTERES_RESENA}"
              placeholder="Comparte qué te pareció este libro..."
              required
            ></textarea>
            <button class="btn btn-primary" type="submit">Publicar reseña</button>
          </fieldset>
          <div class="alert d-none mt-3 mb-0" data-mensaje-form role="status"></div>
        </form>
      `;

      const form = bloqueNuevaResena.querySelector("[data-form-resena]");
      const fieldset = form.querySelector("fieldset");
      const textarea = form.elements.texto;
      const contadorChars = form.querySelector("[data-contador-chars]");
      const avisoForm = form.querySelector("[data-mensaje-form]");

      textarea.addEventListener("input", () => {
        contadorChars.textContent = `${textarea.value.length} / ${MAX_CARACTERES_RESENA}`;
      });

      form.addEventListener("submit", async (evento) => {
        evento.preventDefault();
        if (fieldset.disabled) return;

        const texto = textarea.value.trim();
        if (!texto) {
          mostrarMensaje(avisoForm, "La reseña no puede estar vacía.", "danger");
          textarea.focus();
          return;
        }

        fieldset.disabled = true;
        ocultarMensaje(avisoForm);
        ocultarMensaje(avisoLista);

        try {
          const respuesta = await solicitar(API.Resenas, {
            metodo: "POST",
            datos: { libro_id: libroId, texto }
          });
          resenas.unshift(respuesta.data);
          form.reset();
          contadorChars.textContent = `0 / ${MAX_CARACTERES_RESENA}`;
          pintarListaResenas();
          mostrarMensaje(avisoForm, respuesta.mensaje, "success");
        } catch (error) {
          if (error.estado === 401) {
            sesionActiva = false;
            pintarSelectorEstrellas();
            pintarFormularioNuevaResena();
          } else {
            mostrarMensaje(avisoForm, error.message, "danger");
          }
        } finally {
          fieldset.disabled = false;
        }
      });
    }

    function crearTarjetaResena(resena) {
      const articulo = document.createElement("article");
      articulo.className = "card mb-3 tarjeta-resena";
      articulo.dataset.resenaId = resena._id;

      const fecha = formatearFecha(resena.createdAt);
      const indicadorEditada = resena.editada ? " · editada" : "";
      const puedeEditar = !soloLectura && resena.es_propia;

      articulo.innerHTML = `
        <div class="card-body">
          <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
            <div class="d-flex flex-wrap align-items-center gap-2">
              <strong data-autor></strong>
              ${puedeEditar ? '<span class="badge bg-primary-subtle text-primary-emphasis">Tu reseña</span>' : ""}
            </div>
            <small class="text-body-secondary">${escaparHTML(fecha)}${indicadorEditada}</small>
          </div>
          <p class="mb-0 texto-resena" data-texto></p>
          ${puedeEditar ? `
            <div class="d-flex flex-wrap gap-2 mt-3" data-acciones-resena>
              <button type="button" class="btn btn-sm btn-outline-primary" data-editar>Editar</button>
              <button type="button" class="btn btn-sm btn-outline-danger" data-eliminar>Eliminar</button>
            </div>
          ` : ""}
        </div>
      `;

      articulo.querySelector("[data-autor]").textContent = resena.autor || "Lector";
      articulo.querySelector("[data-texto]").textContent = resena.texto;

      if (!puedeEditar) return articulo;

      const btnEditar = articulo.querySelector("[data-editar]");
      const btnEliminar = articulo.querySelector("[data-eliminar]");

      btnEditar.addEventListener("click", () => {
        abrirEdicionInline(articulo, resena);
      });

      btnEliminar.addEventListener("click", async () => {
        if (!window.confirm("¿Eliminar tu reseña de forma permanente?")) return;
        btnEditar.disabled = true;
        btnEliminar.disabled = true;
        ocultarMensaje(avisoLista);

        try {
          await solicitar(`${API.Resenas}/${encodeURIComponent(resena._id)}`, { metodo: "DELETE" });
          resenas = resenas.filter((item) => item._id !== resena._id);
          pintarListaResenas();
          mostrarMensaje(avisoLista, "Reseña eliminada correctamente.", "success");
        } catch (error) {
          if (error.estado === 401) {
            sesionActiva = false;
            pintarSelectorEstrellas();
            pintarFormularioNuevaResena();
            mostrarMensaje(avisoLista, "Tu sesión expiró. Inicia sesión para continuar.", "info");
          } else {
            mostrarMensaje(avisoLista, error.message, "danger");
            btnEditar.disabled = false;
            btnEliminar.disabled = false;
          }
        }
      });

      return articulo;
    }

    function abrirEdicionInline(articulo, resena) {
      const cuerpo = articulo.querySelector(".card-body");
      cuerpo.innerHTML = `
        <form data-form-editar method="post">
          <fieldset>
            <label class="form-label fw-semibold" for="editar-${escaparHTML(resena._id)}">Editar tu reseña</label>
            <textarea
              class="form-control mb-2"
              id="editar-${escaparHTML(resena._id)}"
              name="texto"
              rows="3"
              maxlength="${MAX_CARACTERES_RESENA}"
              required
            ></textarea>
            <div class="d-flex flex-wrap gap-2">
              <button type="submit" class="btn btn-sm btn-primary">Guardar cambios</button>
              <button type="button" class="btn btn-sm btn-outline-secondary" data-cancelar>Cancelar</button>
            </div>
          </fieldset>
          <div class="alert d-none mt-2 mb-0" data-error-edicion role="status"></div>
        </form>
      `;

      const form = cuerpo.querySelector("[data-form-editar]");
      const fieldset = form.querySelector("fieldset");
      const textarea = form.elements.texto;
      const btnCancelar = form.querySelector("[data-cancelar]");
      const errorEdicion = form.querySelector("[data-error-edicion]");

      textarea.value = resena.texto;
      textarea.focus();

      btnCancelar.addEventListener("click", () => {
        pintarListaResenas();
      });

      form.addEventListener("submit", async (evento) => {
        evento.preventDefault();
        if (fieldset.disabled) return;

        const nuevoTexto = textarea.value.trim();
        if (!nuevoTexto) {
          mostrarMensaje(errorEdicion, "La reseña no puede estar vacía.", "danger");
          textarea.focus();
          return;
        }

        fieldset.disabled = true;
        ocultarMensaje(errorEdicion);
        ocultarMensaje(avisoLista);

        try {
          const respuesta = await solicitar(`${API.Resenas}/${encodeURIComponent(resena._id)}`, {
            metodo: "PUT",
            datos: { texto: nuevoTexto }
          });
          resenas = resenas.map((item) => (item._id === resena._id ? respuesta.data : item));
          pintarListaResenas();
          mostrarMensaje(avisoLista, respuesta.mensaje, "success");
        } catch (error) {
          if (error.estado === 401) {
            sesionActiva = false;
            pintarSelectorEstrellas();
            pintarFormularioNuevaResena();
            pintarListaResenas();
          } else {
            mostrarMensaje(errorEdicion, error.message, "danger");
            fieldset.disabled = false;
          }
        }
      });
    }

    function pintarListaResenas() {
      contadorResenas.textContent = String(resenas.length);
      listaContenedor.replaceChildren();

      if (!resenas.length) {
        listaContenedor.innerHTML = `
          <div class="alert alert-light border text-center mb-0">
            Todavía no hay reseñas para este libro.${soloLectura ? "" : " ¡Sé el primero en compartir tu opinión!"}
          </div>
        `;
        return;
      }

      for (const resena of resenas) {
        listaContenedor.append(crearTarjetaResena(resena));
      }
    }

    if (!soloLectura) {
      pintarSelectorEstrellas();
      pintarFormularioNuevaResena();
    }
    pintarListaResenas();
  } catch (error) {
    if (contenedor.dataset.libroId !== String(libroId)) return;

    contenedor.innerHTML = `
      <div class="alert alert-danger d-flex flex-wrap justify-content-between align-items-center gap-2 mb-0">
        <span>${escaparHTML(error.message || "No se pudieron cargar las reseñas.")}</span>
        <button type="button" class="btn btn-sm btn-outline-danger" data-reintentar>Reintentar</button>
      </div>
    `;
    contenedor.querySelector("[data-reintentar]").addEventListener("click", () => {
      mostrarSeccionResenas(contenedor, libroId, { alActualizarPromedio, soloLectura });
    });
  }
}
