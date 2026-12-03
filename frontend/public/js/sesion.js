import { API } from "./confi.js";
import { solicitar } from "./http.js";

let consultaActual;

export function obtenerUsuarioActual() {
  consultaActual ??= solicitar(`${API.Usuarios}/me`).finally(() => {
    consultaActual = undefined;
  });
  return consultaActual;
}
