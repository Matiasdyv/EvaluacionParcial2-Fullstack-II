// Comunicación con el backend (Spring Boot).
// La dirección del servidor se configura en el archivo .env (VITE_API_URL).
const BASE_URL = (import.meta.env.VITE_API_URL ?? 'http://localhost:8080').replace(/\/$/, '')
const API = `${BASE_URL}/api/v1`

// Claves de localStorage donde se guarda la sesión: { token, usuario }.
export const SESION_PACIENTE = 'st_sesion'
export const SESION_ADMIN = 'st_sesion_admin'

export const leerSesion = (clave) => {
  try {
    return JSON.parse(localStorage.getItem(clave))
  } catch {
    return null
  }
}
export const guardarSesion = (clave, sesion) => localStorage.setItem(clave, JSON.stringify(sesion))
export const borrarSesion = (clave) => localStorage.removeItem(clave)

export class ErrorApi extends Error {
  constructor(mensaje, estado, detalle) {
    super(mensaje)
    this.name = 'ErrorApi'
    this.estado = estado
    this.detalle = detalle
  }
}

// Elige el mensaje que verá el usuario según lo que respondió el servidor.
function mensajeDeError(estado, datos) {
  if (datos?.errores) return Object.values(datos.errores)[0]
  if (datos?.mensaje) return datos.mensaje
  if (estado === 401) return 'Tu sesión no es válida o expiró. Inicia sesión nuevamente.'
  if (estado === 403) return 'No tienes permiso para realizar esta acción.'
  return 'Ocurrió un error en el servidor. Intenta nuevamente.'
}

// "sesion" indica de quién es el token que se envía (paciente o admin). Sin sesión, la ruta es pública.
async function peticion(metodo, ruta, { cuerpo, sesion } = {}) {
  const headers = { Accept: 'application/json' }
  if (cuerpo !== undefined) headers['Content-Type'] = 'application/json'
  const token = sesion ? leerSesion(sesion)?.token : null
  if (token) headers.Authorization = `Bearer ${token}`

  let respuesta
  try {
    respuesta = await fetch(`${API}${ruta}`, {
      method: metodo,
      headers,
      body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
    })
  } catch {
    throw new ErrorApi('No se pudo conectar con el servidor. Intenta nuevamente.', 0)
  }

  let datos = null
  try {
    datos = await respuesta.json()
  } catch {
    datos = null // respuesta sin cuerpo
  }

  if (!respuesta.ok) {
    // Token vencido o inválido: se descarta para no seguir enviándolo.
    if (respuesta.status === 401 && token) borrarSesion(sesion)
    throw new ErrorApi(mensajeDeError(respuesta.status, datos), respuesta.status, datos)
  }
  return datos
}

export const get = (ruta, sesion) => peticion('GET', ruta, { sesion })
export const post = (ruta, cuerpo, sesion) => peticion('POST', ruta, { cuerpo, sesion })
export const put = (ruta, cuerpo, sesion) => peticion('PUT', ruta, { cuerpo, sesion })
export const del = (ruta, sesion) => peticion('DELETE', ruta, { sesion })

// Convierte una llamada en { ok: true, ...datos } o { ok: false, error, estado }, sin lanzar excepciones de la API.
export async function conResultado(accion) {
  try {
    return { ok: true, ...(await accion()) }
  } catch (e) {
    if (e instanceof ErrorApi) return { ok: false, error: e.message, estado: e.estado }
    throw e
  }
}
