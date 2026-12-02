export async function solicitar(url, { metodo = "GET", datos, cuenta = true } = {}) {
  const opciones = { method: metodo, credentials: cuenta ? "include" : "omit" };
  if (datos !== undefined) {
    opciones.headers = { "Content-Type": "application/json" };
    opciones.body = JSON.stringify(datos);
  }

  let respuesta;
  try {
    respuesta = await fetch(url, opciones);
  } catch {
    throw new Error("No se pudo conectar con la API. Inténtalo de nuevo.");
  }

  if (respuesta.status === 204) return;
  const contenido = await respuesta.json().catch(() => null);
  if (!respuesta.ok || contenido === null) {
    throw Object.assign(new Error(contenido?.mensaje || "No se pudo completar la solicitud."), { estado: respuesta.status });
  }
  return contenido;
}

