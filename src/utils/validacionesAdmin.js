import { esEmailValido, esRutValido, esTelefonoValido } from './validaciones'

// Validaciones del área de administración (sin React, fáciles de probar).

export const esCorreoAdminValido = (correo) =>
  /^[a-zA-Z0-9._%+-]+@(duoc\.cl|profesor\.duoc\.cl|gmail\.com)$/.test(correo.trim())

// Devuelve un mensaje por cada campo con problemas del inicio de sesión del administrador.
export function validarLoginAdmin({ correo, password }) {
  const errores = {}

  const c = correo.trim()
  if (c === '') errores.correo = 'El correo es obligatorio.'
  else if (c.length > 100) errores.correo = 'Máximo 100 caracteres permitidos.'
  else if (!esCorreoAdminValido(c)) errores.correo = 'Debe ser @duoc.cl, @profesor.duoc.cl o @gmail.com.'

  if (password === '') errores.password = 'La contraseña es obligatoria.'
  else if (password.length < 4 || password.length > 10) {
    errores.password = 'La contraseña debe tener entre 4 y 10 caracteres.'
  }

  return errores
}

export const PRECIO_MINIMO = 1000
export const PRECIO_MAXIMO = 1000000

// Valida el valor de una consulta escrito por el administrador. Devuelve un mensaje o ''.
export function validarPrecio(texto) {
  const valor = String(texto).trim()
  if (valor === '') return 'Ingresa un valor.'
  const numero = Number(valor)
  if (!Number.isInteger(numero)) return 'El valor debe ser un número entero, sin decimales.'
  if (numero < PRECIO_MINIMO || numero > PRECIO_MAXIMO) {
    return 'El valor debe estar entre $1.000 y $1.000.000.'
  }
  return ''
}

// Valida el nombre de una especialidad. Devuelve un mensaje o ''.
export function validarNombreEspecialidad(texto) {
  const nombre = String(texto).trim()
  if (nombre === '') return 'El nombre es obligatorio.'
  if (nombre.length > 80) return 'Máximo 80 caracteres permitidos.'
  return ''
}

export const DURACION_MINIMA = 5
export const DURACION_MAXIMA = 120

// Valida el formulario de un médico. Devuelve un mensaje por cada campo con problemas.
export function validarMedico({ nombre, especialidadId, precio, horaInicio, horaFin, duracion }) {
  const errores = {}

  const n = String(nombre).trim()
  if (n === '') errores.nombre = 'El nombre es obligatorio.'
  else if (n.length > 100) errores.nombre = 'Máximo 100 caracteres permitidos.'

  if (!especialidadId) errores.especialidadId = 'Selecciona una especialidad.'

  const errorPrecio = validarPrecio(precio)
  if (errorPrecio) errores.precio = errorPrecio

  if (!horaInicio) errores.horaInicio = 'La hora de inicio es obligatoria.'
  if (!horaFin) errores.horaFin = 'La hora de término es obligatoria.'
  if (horaInicio && horaFin && horaInicio >= horaFin) {
    errores.horaFin = 'La hora de término debe ser posterior a la de inicio.'
  }

  const d = String(duracion).trim()
  if (d === '') errores.duracion = 'La duración es obligatoria.'
  else if (!Number.isInteger(Number(d)) || Number(d) < DURACION_MINIMA || Number(d) > DURACION_MAXIMA) {
    errores.duracion = `La duración debe ser un número entero entre ${DURACION_MINIMA} y ${DURACION_MAXIMA} minutos.`
  }

  return errores
}

export const ROLES = ['ADMIN', 'PACIENTE']

// Valida el formulario de un usuario creado por el administrador.
// "esNuevo" indica que la contraseña es obligatoria; al editar, vacía significa "no cambiarla".
export function validarUsuarioAdmin(
  { rut, nombre, email, telefono, fechaNacimiento, rol, password },
  esNuevo,
  hoy = new Date().toISOString().slice(0, 10)
) {
  const errores = {}

  if (String(rut).trim() === '') errores.rut = 'El RUT es obligatorio.'
  else if (!esRutValido(rut)) errores.rut = 'RUT inválido (ej: 12345678-5).'

  const n = String(nombre).trim()
  if (n === '') errores.nombre = 'El nombre es obligatorio.'
  else if (n.length > 100) errores.nombre = 'Máximo 100 caracteres permitidos.'

  const e = String(email).trim()
  if (e === '') errores.email = 'El correo es obligatorio.'
  else if (e.length > 100) errores.email = 'Máximo 100 caracteres permitidos.'
  else if (!esEmailValido(e)) errores.email = 'Correo inválido.'

  if (String(telefono).trim() !== '' && !esTelefonoValido(String(telefono))) {
    errores.telefono = 'Teléfono inválido (ej: 912345678).'
  }

  if (fechaNacimiento && fechaNacimiento >= hoy) {
    errores.fechaNacimiento = 'La fecha de nacimiento debe ser pasada.'
  }

  if (!ROLES.includes(rol)) errores.rol = 'Selecciona un rol.'

  if (esNuevo && password === '') errores.password = 'La contraseña es obligatoria.'
  else if (password !== '' && (password.length < 6 || password.length > 60)) {
    errores.password = 'La contraseña debe tener entre 6 y 60 caracteres.'
  }

  return errores
}