import { API } from "./confi.js";
import { solicitar } from "./http.js";
import { obtenerUsuarioActual } from "./sesion.js";

document.addEventListener("DOMContentLoaded", async function () {
  const mimenupersonal = document.getElementById("mimenupersonal");

  if (!mimenupersonal) return;

  mimenupersonal.innerHTML = `
    <nav class="container d-flex flex-wrap align-items-center justify-content-between gap-2 py-3" aria-label="Navegación principal">
      <a class="fw-semibold text-decoration-none" href="index.html">Círculo Lector</a>
      <div class="nav align-items-center">
        <a class="nav-link" href="catalogo.html">Catálogo</a>
        <a class="nav-link d-none" href="autores.html" data-menu-admin>Autores</a>
        <a class="nav-link d-none" href="editoriales.html" data-menu-admin>Editoriales</a>
        <a class="nav-link d-none" href="generos.html" data-menu-admin>Géneros</a>
        <a class="nav-link d-none" href="lecturas.html" data-menu-lector>Mis lecturas</a>
        <a class="nav-link d-none" href="listas.html" data-menu-lector>Listas personalizadas</a>
        <a class="nav-link d-none" href="usuarios-lectores.html" data-menu-admin>Usuarios Lectoras</a>
        <a class="nav-link" href="perfil.html">Mi cuenta</a>
        <button class="btn btn-sm btn-outline-secondary ms-2 d-none" type="button" data-cerrar-sesion>Cerrar sesión</button>
      </div>
    </nav>
    <p class="px-3 mb-0 small text-danger" role="alert" data-error-sesion></p>
  `;

  const pagina = window.location.pathname.split("/").pop() || "index.html";
  const enlaceActual = Array.from(mimenupersonal.querySelectorAll("a"))
    .find((enlace) => enlace.getAttribute("href") === pagina);
  enlaceActual?.setAttribute("aria-current", "page");

  const botonSalir = mimenupersonal.querySelector("[data-cerrar-sesion]");
  const aviso = mimenupersonal.querySelector("[data-error-sesion]");

  const usuario = await obtenerUsuarioActual().catch(() => null);
  const enlaces = usuario?.rol === "admin" ? "[data-menu-admin]" : "[data-menu-lector]";
  mimenupersonal.querySelectorAll(enlaces).forEach(enlace => enlace.classList.remove("d-none"));
  if (!usuario) return;

  botonSalir.classList.remove("d-none");
  botonSalir.addEventListener("click", async () => {
    botonSalir.disabled = true;
    aviso.textContent = "";
    try {
      await solicitar(`${API.Usuarios}/logout`, { metodo: "POST" });
      window.location.replace("login.html");
    } catch (error) {
      aviso.textContent = error.message;
      botonSalir.disabled = false;
    }
  });
});
