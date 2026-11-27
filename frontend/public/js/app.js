const API_BASE = 'http://localhost:3000/api';

async function cargarFiltros() {
  const selectGenero = document.getElementById('selectGenero');
  const selectAutor = document.getElementById('selectAutor');
  if (!selectGenero || !selectAutor) return;

  try {
    const [resGeneros, resAutores] = await Promise.all([
      fetch(`${API_BASE}/generos`),
      fetch(`${API_BASE}/autores`)
    ]);

    const generos = await resGeneros.json();
    const autores = await resAutores.json();

    generos.forEach((g) => {
      const opt = document.createElement('option');
      opt.value = g._id;
      opt.textContent = g.nombre;
      selectGenero.appendChild(opt);
    });

    autores.forEach((a) => {
      const opt = document.createElement('option');
      opt.value = a._id;
      opt.textContent = a.nombre;
      selectAutor.appendChild(opt);
    });
  } catch (err) {
    console.error('Error cargando filtros:', err);
  }
}

async function cargarLibros() {
  const contenedor = document.getElementById('contenedorLibros');
  const mensaje = document.getElementById('mensajeEstado');
  if (!contenedor) return;

  const titulo = document.getElementById('inputBuscarTitulo')?.value.trim() || '';
  const genero = document.getElementById('selectGenero')?.value || '';
  const autor = document.getElementById('selectAutor')?.value || '';

  const params = new URLSearchParams();
  if (titulo) params.append('titulo', titulo);
  if (genero) params.append('genero', genero);
  if (autor) params.append('autor', autor);

  const queryString = params.toString();
  const url = `${API_BASE}/libros${queryString ? `?${queryString}` : ''}`;

  try {
    const res = await fetch(url);
    const libros = await res.json();

    contenedor.innerHTML = '';

    if (!Array.isArray(libros) || libros.length === 0) {
      mensaje.textContent = 'No se encontraron libros con los criterios seleccionados.';
      mensaje.classList.remove('d-none');
      return;
    }

    mensaje.classList.add('d-none');

    libros.forEach((libro) => {
      const autorNombre = libro.autor?.nombre || 'Autor no disponible';
      const portada = libro.portadaUrl || 'https://via.placeholder.com/300x420?text=Sin+Portada';

      const col = document.createElement('div');
      col.className = 'col';
      col.innerHTML = `
        <div class="card h-100 shadow-sm">
          <img src="${portada}" class="card-img-top" alt="${libro.titulo}" style="height: 240px; object-fit: cover;" />
          <div class="card-body d-flex flex-column">
            <h5 class="card-title">${libro.titulo}</h5>
            <p class="card-text text-muted mb-3">${autorNombre}</p>
            <a href="detalle.html?id=${libro._id}" class="btn btn-primary mt-auto">Ver detalle</a>
          </div>
        </div>
      `;
      contenedor.appendChild(col);
    });
  } catch (err) {
    console.error('Error al cargar libros:', err);
    mensaje.textContent = 'Error al conectar con la API de libros.';
    mensaje.classList.remove('d-none');
  }
}

async function cargarDetalleLibro() {
  const contenedor = document.getElementById('contenedorDetalle');
  const alerta = document.getElementById('alertaDetalle');
  if (!contenedor || !alerta) return;

  const params = new URLSearchParams(window.location.search);
  const id = params.get('id');

  if (!id) {
    alerta.textContent = 'No se especificó ningún libro.';
    alerta.classList.remove('d-none');
    return;
  }

  try {
    const res = await fetch(`${API_BASE}/libros/${id}`);
    const data = await res.json();

    if (!res.ok) {
      alerta.textContent = data.mensaje || 'El libro consultado no existe.';
      alerta.classList.remove('d-none');
      return;
    }

    document.getElementById('detalleTitulo').textContent = data.titulo;
    document.getElementById('detalleAutor').textContent = data.autor?.nombre || 'No disponible';
    document.getElementById('detalleGenero').textContent = data.genero?.nombre || 'No disponible';
    document.getElementById('detalleEditorial').textContent = data.editorial?.nombre || 'No disponible';
    document.getElementById('detalleSinopsis').textContent = data.sinopsis || 'Sin sinopsis disponible.';

    const portadaImg = document.getElementById('detallePortada');
    portadaImg.src = data.portadaUrl || 'https://via.placeholder.com/400x550?text=Sin+Portada';
    portadaImg.alt = data.titulo;

    const precioEl = document.getElementById('detallePrecio');
    if (typeof data.precio === 'number') {
      precioEl.textContent = `Precio: $${data.precio.toFixed(2)}`;
      precioEl.classList.remove('d-none');
    }

    contenedor.classList.remove('d-none');
  } catch (err) {
    console.error('Error al cargar detalle:', err);
    alerta.textContent = 'Error al consultar el detalle del libro.';
    alerta.classList.remove('d-none');
  }
}

document.addEventListener('DOMContentLoaded', () => {
  if (document.getElementById('contenedorLibros')) {
    cargarFiltros();
    cargarLibros();

    document.getElementById('inputBuscarTitulo')?.addEventListener('input', cargarLibros);
    document.getElementById('selectGenero')?.addEventListener('change', cargarLibros);
    document.getElementById('selectAutor')?.addEventListener('change', cargarLibros);
    document.getElementById('btnLimpiarFiltros')?.addEventListener('click', () => {
      document.getElementById('inputBuscarTitulo').value = '';
      document.getElementById('selectGenero').value = '';
      document.getElementById('selectAutor').value = '';
      cargarLibros();
    });
  }

  if (document.getElementById('contenedorDetalle')) {
    cargarDetalleLibro();
  }
});