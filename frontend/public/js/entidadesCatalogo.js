import { API } from "./confi.js";
import { solicitar } from "./http.js";
import { escaparHTML } from "./libros.js";
import { obtenerUsuarioActual } from "./sesion.js";

const entidades = {
  autores: {
    recurso: API.Autores,
    singular: "autor",
    plural: "autores",
    campoNombre: "nombre_completo",
    valoresFila: autor => [autor.nacionalidad, fechaCorta(autor.fecha_nacimiento)]
  },
  editoriales: {
    recurso: API.Editoriales,
    singular: "editorial",
    plural: "editoriales",
    campoNombre: "nombre_editorial",
    valoresFila: editorial => [editorial.pais_origen, editorial.anio_fundacion, editorial.sitio_web]
  },
  generos: {
    recurso: API.Generos,
    singular: "género",
    plural: "géneros",
    campoNombre: "nombre_genero",
    valoresFila: genero => [genero.descripcion, genero.activo === false ? "Inactivo" : "Activo"]
  }
};
const { recurso, singular, plural, campoNombre, valoresFila } = entidades[document.body.dataset.catalogo];
const tabla = document.getElementById("tablaEntidades");
const filas = document.getElementById("filasEntidades");
const estado = document.getElementById("estadoEntidades");
const reintentar = document.getElementById("reintentarEntidades");
const mensaje = document.getElementById("mensajeEntidad");
const agregar = document.getElementById("agregarEntidad");
const modal = document.getElementById("modalEntidad");
const tituloModal = document.getElementById("tituloModalEntidad");
const formulario = document.getElementById("formEntidad");
const campos = formulario.querySelector("fieldset");
const aviso = formulario.querySelector("[data-mensaje]");
const permisoAdmin = obtenerUsuarioActual().then(usuario => usuario.rol === "admin").catch(() => false);
const eliminaciones = new Set();
let registros = [];
let edicion;
let revisionListado = 0;

function fechaCorta(valor) {
  return typeof valor === "string" ? valor.slice(0, 10) : "";
}

function obtenerNombre(registro) {
  return registro[campoNombre] || (campoNombre === "nombre_genero" ? registro.nombre : "");
}

function renderizarFila(registro, esAdmin) {
  const nombre = escaparHTML(obtenerNombre(registro) || "Sin nombre");
  const id = escaparHTML(registro._id);
  const valores = valoresFila(registro);
  const columnas = valores.map(valor => `<td class="text-break">${escaparHTML(valor === "" || valor == null ? "—" : valor)}</td>`).join("");
  return `
    <tr>
      <th scope="row" class="text-break">${nombre}</th>
      ${columnas}
      ${esAdmin ? `
        <td class="text-end">
          <div class="d-inline-flex gap-2">
            <button type="button" class="btn btn-sm btn-light border d-inline-flex" data-editar="${id}"
              aria-label="Editar ${singular} «${nombre}»" title="Editar ${singular}">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75"
                stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M4 16 16 4l4 4L8 20l-5 1 1-5ZM14 6l4 4" />
              </svg>
            </button>
            <button type="button" class="btn btn-sm btn-outline-danger d-inline-flex" data-eliminar="${id}"
              aria-label="Eliminar ${singular} «${nombre}»" title="Eliminar ${singular}" ${eliminaciones.has(registro._id) ? "disabled" : ""}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75"
                stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M3 6h18M8 6V3h8v3m3 0-1 15H6L5 6m4 4v7m6-7v7" />
              </svg>
            </button>
          </div>
        </td>` : ""}
    </tr>`;
}

async function cargarEntidades() {
  const revision = ++revisionListado;
  tabla.hidden = true;
  reintentar.hidden = true;
  estado.className = "alert alert-light";
  estado.textContent = `Cargando ${plural}…`;

  try {
    const [datos, esAdmin] = await Promise.all([solicitar(recurso, { cuenta: false }), permisoAdmin]);
    if (revision !== revisionListado) return;
    registros = datos;
    if (!registros.length) {
      estado.textContent = `Todavía no hay ${plural} en el catálogo.`;
      return;
    }
    filas.innerHTML = registros.map(registro => renderizarFila(registro, esAdmin)).join("");
    tabla.hidden = false;
    estado.classList.add("d-none");
  } catch (error) {
    if (revision !== revisionListado) return;
    estado.className = "alert alert-danger";
    estado.textContent = error.message;
    reintentar.hidden = false;
  }
}

function abrirFormulario(registro, boton) {
  if (campos.disabled) return;
  formulario.reset();
  const valores = new FormData(formulario);
  for (const nombre of valores.keys()) {
    const campo = formulario.elements[nombre];
    const valor = nombre === campoNombre ? obtenerNombre(registro || {}) : registro?.[nombre];
    if (nombre === "activo") campo.value = String(valor !== false);
    else campo.value = campo.type === "date" ? fechaCorta(valor) : (valor ?? "");
  }
  edicion = { id: registro?._id, iniciales: new FormData(formulario) };
  tituloModal.textContent = `${registro ? "Editar" : "Agregar"} ${singular}`;
  aviso.className = "alert d-none";
  aviso.textContent = "";
  mensaje.classList.add("d-none");
  bootstrap.Modal.getOrCreateInstance(modal).show(boton);
}

function mostrarResultado(texto, tipo) {
  mensaje.className = `alert alert-${tipo}`;
  mensaje.textContent = texto;
}

async function guardarEntidad(evento) {
  evento.preventDefault();
  if (campos.disabled || !edicion) return;

  const valores = Array.from(new FormData(formulario));
  const datos = Object.fromEntries(valores.filter(([campo, valor]) => !edicion.id || valor !== edicion.iniciales.get(campo)));
  if (Object.hasOwn(datos, "anio_fundacion")) {
    if (datos.anio_fundacion) datos.anio_fundacion = formulario.elements.anio_fundacion.valueAsNumber;
    else if (edicion.id) datos.anio_fundacion = null;
    else delete datos.anio_fundacion;
  }
  if (Object.hasOwn(datos, "activo")) datos.activo = datos.activo === "true";
  if (!Object.keys(datos).length) {
    aviso.className = "alert alert-light";
    aviso.textContent = "No hay cambios para guardar.";
    return;
  }

  campos.disabled = true;
  aviso.className = "alert alert-light";
  aviso.textContent = "Guardando…";
  try {
    const url = edicion.id ? `${recurso}/${encodeURIComponent(edicion.id)}` : recurso;
    const respuesta = await solicitar(url, { metodo: edicion.id ? "PUT" : "POST", datos });
    bootstrap.Modal.getInstance(modal)?.hide();
    edicion = null;
    mostrarResultado(respuesta.mensaje, "success");
    cargarEntidades();
  } catch (error) {
    aviso.className = "alert alert-danger";
    aviso.textContent = error.message;
  } finally {
    campos.disabled = false;
  }
}

async function eliminarEntidad(registro, boton) {
  const nombre = obtenerNombre(registro) || `esta entrada de ${plural}`;
  if (!window.confirm(`¿Eliminar «${nombre}» de forma permanente?`)) return;

  const id = registro._id;
  eliminaciones.add(id);
  boton.disabled = true;
  mensaje.classList.add("d-none");
  try {
    const respuesta = await solicitar(`${recurso}/${encodeURIComponent(id)}`, { metodo: "DELETE" });
    mostrarResultado(respuesta.mensaje, "success");
    cargarEntidades();
  } catch (error) {
    mostrarResultado(error.message, "danger");
    if (error.estado === 404) cargarEntidades();
  } finally {
    eliminaciones.delete(id);
    const botonActual = filas.querySelector(`button[data-eliminar="${CSS.escape(id)}"]`);
    if (botonActual) botonActual.disabled = false;
  }
}

permisoAdmin.then(esAdmin => {
  if (!esAdmin) return;
  agregar.classList.remove("d-none");
  document.getElementById("columnaAcciones").classList.remove("d-none");
  agregar.addEventListener("click", () => abrirFormulario(null, agregar));
  filas.addEventListener("click", evento => {
    const boton = evento.target.closest("button[data-editar], button[data-eliminar]");
    if (!boton) return;
    const id = boton.dataset.eliminar ?? boton.dataset.editar;
    const registro = registros.find(item => item._id === id);
    if (!registro || eliminaciones.has(id)) return;
    if (boton.dataset.eliminar) eliminarEntidad(registro, boton);
    else abrirFormulario(registro, boton);
  });
  formulario.addEventListener("submit", guardarEntidad);
  modal.addEventListener("shown.bs.modal", () => formulario.elements[campoNombre].focus());
});

reintentar.addEventListener("click", cargarEntidades);
cargarEntidades();
