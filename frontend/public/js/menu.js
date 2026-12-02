document.addEventListener("DOMContentLoaded", function () {
  const mimenupersonal = document.getElementById("mimenupersonal");

  if (!mimenupersonal) return;

  mimenupersonal.innerHTML = `
    <nav class="container d-flex flex-wrap align-items-center justify-content-between gap-2 py-3" aria-label="Navegación principal">
      <a class="fw-semibold text-decoration-none" href="index.html">Círculo Lector</a>
      <div class="nav">
        <a class="nav-link" href="catalogo.html">Catálogo</a>
        <a class="nav-link" href="lecturas.html">Mis lecturas</a>
        <a class="nav-link" href="listas.html">Listas personalizadas</a>
        <a class="nav-link" href="perfil.html">Mi cuenta</a>
      </div>
    </nav>
  `;

  const pagina = window.location.pathname.split("/").pop();
  if (["catalogo.html", "perfil.html", "lecturas.html", "listas.html"].includes(pagina)) {
    mimenupersonal.querySelector(`a[href="${pagina}"]`).setAttribute("aria-current", "page");
  }
});
