import { API } from "./confi.js";
import { solicitar } from "./http.js";
import { escaparHTML, obtenerAutor, obtenerGenero, obtenerPortada, configurarPortadas } from "./libros.js";

function mensaje(elemento, texto, tipo = "danger") {
  elemento.className = `alert alert-${tipo} mt-3`;
  elemento.textContent = texto;
}

function pedirAcceso(elemento) {
  elemento.className = "alert alert-info";
  elemento.innerHTML = '<a class="alert-link" href="login.html?sesion=1">Inicia sesión</a> para consultar y organizar tus listas.';
}

// Se llama desde el detalle del catálogo; no modifica las lecturas del usuario.
export async function mostrarAccionesListas(contenedor, libroId) {
  contenedor.textContent = "Cargando tus listas...";
  try {
    const listas = await solicitar(API.Listas);
    contenedor.innerHTML = `
      <h5>Agregar a una lista personalizada</h5>
      ${listas.length ? `<form method="post">
        <fieldset>
          <label class="form-label" for="seleccionLista">Lista</label>
          <select class="form-select mb-3" id="seleccionLista" name="lista" required>
            <option value="">Selecciona una lista</option>
            ${listas.map(lista => {
              const contiene = lista.libros.some(id => id === libroId);
              return `<option value="${escaparHTML(lista._id)}" ${contiene ? "disabled" : ""}>${escaparHTML(lista.nombre_lista)}${contiene ? " (ya contiene el libro)" : ""}</option>`;
            }).join("")}
          </select>
          <button class="btn btn-primary" type="submit">Agregar a la lista</button>
        </fieldset>
        <div class="d-none mt-3" data-mensaje role="status"></div>
      </form>` : '<p class="text-body-secondary">Todavía no tienes listas personalizadas.</p>'}
      <a class="d-inline-block mt-3" href="listas.html">Crear o consultar mis listas</a>`;

    const formulario = contenedor.querySelector("form");
    if (!formulario) return;
    formulario.addEventListener("submit", async evento => {
      evento.preventDefault();
      const campos = formulario.querySelector("fieldset");
      if (campos.disabled) return;
      const aviso = formulario.querySelector("[data-mensaje]");
      const listaId = formulario.elements.lista.value;
      campos.disabled = true;
      try {
        const resultado = await solicitar(`${API.Listas}/${encodeURIComponent(listaId)}/libros`, {
          metodo: "POST", datos: { libro_id: libroId }
        });
        const opcion = formulario.elements.lista.selectedOptions[0];
        opcion.disabled = true;
        opcion.textContent += " (ya contiene el libro)";
        formulario.reset();
        mensaje(aviso, resultado.mensaje, "success");
      } catch (error) {
        if (error.estado === 401) pedirAcceso(contenedor);
        else mensaje(aviso, error.message);
      } finally {
        campos.disabled = false;
      }
    });
  } catch (error) {
    if (error.estado === 401) pedirAcceso(contenedor);
    else {
      mensaje(contenedor, error.message);
      const boton = document.createElement("button");
      boton.type = "button";
      boton.className = "btn btn-outline-secondary ms-2";
      boton.textContent = "Reintentar";
      boton.addEventListener("click", () => {
        contenedor.className = "mt-4";
        mostrarAccionesListas(contenedor, libroId);
      });
      contenedor.append(boton);
    }
  }
}

function iniciarPaginaListas() {
  const contenido = document.getElementById("contenidoListas");
  const aviso = document.getElementById("mensajeListas");
  const reintentar = document.getElementById("reintentarListas");
  const formulario = document.getElementById("formLista");
  const eliminar = document.getElementById("eliminarLista");
  const detalle = document.getElementById("detalleLista");
  const contenedor = document.getElementById("librosLista");
  let listas = [];
  let seleccionada = null;
  let ocupado = false;

  async function ejecutar(tarea) {
    if (ocupado) return;
    ocupado = true;
    aviso.classList.add("d-none");
    contenido.querySelectorAll("button, fieldset").forEach(campo => { campo.disabled = true; });
    try {
      await tarea();
    } catch (error) {
      if (error.estado === 401) {
        contenido.hidden = true;
        pedirAcceso(aviso);
      } else mensaje(aviso, error.message);
    } finally {
      ocupado = false;
      contenido.querySelectorAll("button, fieldset").forEach(campo => { campo.disabled = false; });
    }
  }

  function mostrarListas() {
    const grupo = document.getElementById("misListas");
    grupo.replaceChildren();
    if (!listas.length) grupo.textContent = "Todavía no tienes listas. Crea la primera.";
    for (const lista of listas) {
      const boton = document.createElement("button");
      boton.type = "button";
      boton.className = "list-group-item list-group-item-action text-break";
      boton.textContent = lista.nombre_lista;
      if (lista._id === seleccionada?._id) {
        boton.classList.add("active");
        boton.setAttribute("aria-current", "true");
      }
      boton.addEventListener("click", () => ejecutar(async () => {
        const guardada = await solicitar(`${API.Listas}/${lista._id}`);
        mostrarDetalle(guardada);
      }));
      grupo.append(boton);
    }
  }

  function mostrarDetalle(lista) {
    seleccionada = lista;
    formulario.elements.nombre.value = lista?.nombre_lista || "";
    formulario.elements.descripcion.value = lista?.descripcion || "";
    document.getElementById("tituloFormularioLista").textContent = lista ? "Editar lista" : "Nueva lista";
    document.getElementById("guardarLista").textContent = lista ? "Guardar cambios" : "Crear lista";
    eliminar.hidden = !lista;
    detalle.hidden = !lista;
    mostrarListas();
    contenedor.replaceChildren();
    if (!lista) return;
    document.getElementById("tituloLibrosLista").textContent = `Libros de ${lista.nombre_lista}`;
    if (!lista.libros.length) {
      contenedor.innerHTML = '<div class="col-12"><div class="alert alert-info text-center py-4">Esta lista todavía no tiene libros disponibles. Agrega alguno desde el catálogo.</div></div>';
      return;
    }
    for (const libro of lista.libros) {
      const columna = document.createElement("div");
      columna.className = "col-sm-6";
      columna.innerHTML = `
        <article class="card h-100 shadow-sm tarjeta-libro">
          <div class="contenedor-portada">
            <img class="portada-libro" src="${escaparHTML(obtenerPortada(libro))}" alt="Portada de ${escaparHTML(libro.titulo)}" loading="lazy" />
          </div>
          <div class="card-body d-flex flex-column">
            <span class="badge bg-primary-subtle text-primary-emphasis mb-2 align-self-start">${escaparHTML(obtenerGenero(libro))}</span>
            <h3 class="card-title">${escaparHTML(libro.titulo)}</h3>
            <p class="text-secondary mb-3">${escaparHTML(obtenerAutor(libro))}</p>
            <a class="btn btn-outline-secondary mt-auto mb-2" href="catalogo.html?libro=${encodeURIComponent(libro._id)}">Ver detalle</a>
            <button class="btn btn-outline-danger" type="button">Quitar de esta lista</button>
          </div>
        </article>`;
      columna.querySelector("button").addEventListener("click", () => {
        if (ocupado || !window.confirm("¿Quitar este libro de la lista?")) return;
        ejecutar(async () => {
          const resultado = await solicitar(`${API.Listas}/${lista._id}/libros/${libro._id}`, { metodo: "DELETE" });
          mostrarDetalle(resultado.data);
          mensaje(aviso, resultado.mensaje, "success");
        });
      });
      contenedor.append(columna);
    }
    configurarPortadas(contenedor);
  }

  formulario.addEventListener("submit", evento => {
    evento.preventDefault();
    ejecutar(async () => {
      const resultado = await solicitar(seleccionada ? `${API.Listas}/${seleccionada._id}` : API.Listas, {
        metodo: seleccionada ? "PUT" : "POST",
        datos: { nombre_lista: formulario.elements.nombre.value, descripcion: formulario.elements.descripcion.value }
      });
      listas = listas.filter(lista => lista._id !== resultado.data._id);
      listas.unshift(resultado.data);
      mostrarDetalle(resultado.data);
      mensaje(aviso, resultado.mensaje, "success");
    });
  });

  eliminar.addEventListener("click", () => {
    if (ocupado || !seleccionada || !window.confirm("¿Eliminar esta lista? Los libros y tus lecturas se conservan.")) return;
    ejecutar(async () => {
      await solicitar(`${API.Listas}/${seleccionada._id}`, { metodo: "DELETE" });
      listas = listas.filter(lista => lista._id !== seleccionada._id);
      mostrarDetalle(null);
      mensaje(aviso, "Lista eliminada correctamente.", "success");
    });
  });
  document.getElementById("nuevaLista").addEventListener("click", () => {
    if (ocupado) return;
    mostrarDetalle(null);
    aviso.classList.add("d-none");
    formulario.elements.nombre.focus();
  });

  function cargar() {
    ejecutar(async () => {
      reintentar.hidden = true;
      try {
        listas = await solicitar(API.Listas);
        mostrarDetalle(null);
        contenido.hidden = false;
      } catch (error) {
        reintentar.hidden = error.estado === 401;
        throw error;
      }
    });
  }
  reintentar.addEventListener("click", cargar);
  cargar();
}

if (document.body.dataset.pagina === "listas") iniciarPaginaListas();
