import { API } from "./confi.js";
import { solicitar } from "./http.js";
import { escaparHTML } from "./libros.js";

const tabla = document.getElementById("tablaUsuarios");
const filas = document.getElementById("filasUsuarios");
const estado = document.getElementById("estadoUsuarios");
const reintentar = document.getElementById("reintentarUsuarios");

async function cargarUsuarios() {
  reintentar.hidden = true;
  estado.className = "alert alert-light";
  estado.textContent = "Cargando usuarios lectores…";

  try {
    const usuarios = await solicitar(API.Usuarios);
    const lectores = usuarios.filter(usuario => usuario.rol === "lector" || usuario.rol === undefined)
      .sort((primero, segundo) => (primero.nombre_usuario ?? "").localeCompare(segundo.nombre_usuario ?? "", "es"));
    if (!lectores.length) {
      estado.textContent = "Todavía no hay usuarios lectores registrados.";
      return;
    }

    filas.innerHTML = lectores.map(usuario => {
      const activo = usuario.estado === "activo" || usuario.estado === undefined;
      return `
        <tr>
          <th scope="row">${escaparHTML(usuario.nombre_usuario)}</th>
          <td>${escaparHTML(usuario.correo)}</td>
          <td><span class="badge ${activo ? "text-bg-success" : "text-bg-secondary"}">${activo ? "Activo" : "Inactivo"}</span></td>
        </tr>`;
    }).join("");
    tabla.hidden = false;
    estado.classList.add("d-none");
  } catch (error) {
    if (error.estado === 401) {
      window.location.replace("login.html?sesion=1");
      return;
    }
    estado.className = "alert alert-danger";
    estado.textContent = error.message;
    reintentar.hidden = error.estado === 403;
  }
}

reintentar.addEventListener("click", cargarUsuarios);
cargarUsuarios();
