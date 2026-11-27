document.addEventListener("DOMContentLoaded", function () {
  const mimenupersonal = document.getElementById("mimenupersonal");

  if (!mimenupersonal) return;

  mimenupersonal.innerHTML = `
    <nav class="nav justify-content-center my-3">
      <a class="nav-link" href="index.html">Inicio</a>
      <a class="nav-link" href="catalogo.html">Catálogo</a>
      <a class="nav-link" href="detalle.html">Detalle del libro</a>
    </nav>
  `;
});