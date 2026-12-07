// Sesión del administrador: inicia sesión en el backend y guarda el token JWT.
// Las cuentas de administrador viven en la base de datos; no se pueden registrar desde la web.
import { ErrorApi, SESION_ADMIN, borrarSesion, conResultado, guardarSesion, leerSesion, post } from './api'

export const iniciarSesionAdmin = async (email, password) => {
  const resultado = await conResultado(async () => {
    const r = await post('/acceso/login', { identificador: email.trim(), password })
    if (r.rol !== 'ADMIN') throw new ErrorApi('Correo o contraseña incorrectos.', 401)
    const admin = { id: r.id, nombre: r.nombre, email: r.email }
    guardarSesion(SESION_ADMIN, { token: r.token, usuario: admin })
    return { admin }
  })
  if (!resultado.ok && resultado.estado === 401) {
    return { ok: false, error: 'Correo o contraseña incorrectos.' }
  }
  return resultado
}

export const cerrarSesionAdmin = () => borrarSesion(SESION_ADMIN)

export const obtenerAdminActual = () => leerSesion(SESION_ADMIN)?.usuario ?? null
