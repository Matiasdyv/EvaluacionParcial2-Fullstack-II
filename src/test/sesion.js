// Atajos para tests: inician sesión de verdad contra la API falsa (así queda guardado el token).
import { iniciarSesionAdmin } from '../data/admin'
import { iniciarSesion, registrarUsuario } from '../data/db'

export const PACIENTE = { nombre: 'Ana', rut: '12345678-5', email: 'ana@correo.cl', password: 'clave123' }

export const entrarComoAdmin = () => iniciarSesionAdmin('admin@duoc.cl', 'admin123')

export async function entrarComoPaciente(datos = PACIENTE) {
  await registrarUsuario(datos)
  return iniciarSesion(datos.rut, datos.password)
}