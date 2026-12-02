// Imagen alternativa para libros sin portada
const PORTADA_DEFAULT =
  "data:image/svg+xml;charset=UTF-8," +
  encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg"
         width="240" height="320">
      <rect width="100%" height="100%" fill="#e9ecef"/>
      <text x="50%" y="45%" text-anchor="middle"
            font-size="48">📚</text>
      <text x="50%" y="60%" text-anchor="middle"
            font-size="16" fill="#6c757d">
        Sin portada
      </text>
    </svg>
  `);

// Escapar datos antes de insertarlos en HTML
export function escaparHTML(valor) {
  return String(valor ?? "").replace(
    /[&<>"']/g,
    caracter => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    })[caracter]
  );
}

// Obtener el nombre de un autor
export function obtenerAutor(libro) {
  return libro.autor?.nombre_completo ||
         libro.autor?.nombre ||
         "Autor no registrado";
}

// Obtener el nombre del género
export function obtenerGenero(libro) {
  return libro.genero?.nombre_genero ||
         libro.genero?.nombre ||
         "Género no registrado";
}

// Obtener portada
export function obtenerPortada(libro) {
  const url = libro.portadaUrl;

  if (typeof url === "string" && url.trim()) {
    try {
      const direccion = new URL(url);

      if (["http:", "https:"].includes(direccion.protocol)) {
        return direccion.href;
      }
    } catch {
      // URL inválida: utilizar imagen alternativa
    }
  }

  return PORTADA_DEFAULT;
}

// Evitar imágenes rotas
export function configurarPortadas(contenedor) {
  const elemento = typeof contenedor === 'string' ? document.querySelector(contenedor) : contenedor;
  elemento.querySelectorAll('img.portada-libro').forEach(imagen => {
    const usarAlternativa = () => { imagen.src = PORTADA_DEFAULT; };
    imagen.addEventListener('error', usarAlternativa, { once: true });
    if (imagen.complete && imagen.naturalWidth === 0) usarAlternativa();
  });
}
