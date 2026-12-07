// Acceso a los datos de SaludTotal a través de la API REST del backend.
// Mantiene la forma de datos que ya usaba la interfaz (estados como "Solicitada", código "ST-000123", etc.).
import {
  ErrorApi,
  SESION_ADMIN,
  SESION_PACIENTE,
  borrarSesion,
  conResultado,
  get,
  guardarSesion,
  leerSesion,
  post,
  put,
  del,
} from './api'

export const ESTADOS_CITA = [
  'Solicitada',
  'Confirmada',
  'Atendida',
  'Cancelada',
  'Inasistida',
]

// ---------- Conversión entre el formato del backend y el de la interfaz ----------

const capitalizar = (texto) => texto.charAt(0) + texto.slice(1).toLowerCase() // "SOLICITADA" -> "Solicitada"
const idCita = (numero) => 'ST-' + String(numero).padStart(6, '0')
const numeroCita = (id) => Number(String(id).replace(/^ST-/, ''))
const soloHora = (hora) => String(hora).slice(0, 5) // "10:00:00" -> "10:00"
const fechaCorta = (iso) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` // -> DD/MM/AAAA

const aMedico = (m) => ({
  id: String(m.id),
  nombre: m.nombre,
  especialidad: m.especialidad.nombre,
  especialidadId: String(m.especialidad.id),
  horaInicio: m.horaInicio,
  horaFin: m.horaFin,
  duracion: m.duracionMinutos,
  precio: m.valorConsulta ?? undefined,
})

const aCita = (c) => ({
  id: idCita(c.id),
  paciente: c.paciente,
  especialidad: c.especialidad,
  medico: c.medico,
  fecha: c.fecha,
  hora: soloHora(c.hora),
  observaciones: c.observaciones,
  estado: capitalizar(c.estado),
  valor: c.valorConsulta,
  pago: c.estadoPago ?? null, // 'PAGADO', 'DEVUELTO' o null
})

const aMensaje = (m) => ({
  id: m.id,
  fecha: fechaCorta(m.fecha),
  paciente: m.nombre,
  medico: '—',
  especialidad: '—',
  motivo: m.mensaje,
  asunto: m.motivo,
  email: m.email,
  telefono: m.telefono,
  estado: capitalizar(m.estado),
})

// ---------- Médicos ----------

export const obtenerMedicos = async () => (await get('/profesionales')).map(aMedico)

export const actualizarMedico = (id, { precio }) =>
  conResultado(async () => ({
    medico: aMedico(await put(`/profesionales/${id}/valor-consulta`, { valorConsulta: precio }, SESION_ADMIN)),
  }))

// ---------- Citas ----------

/** Todas las citas del centro (solo administrador). */
export const obtenerCitas = async () => (await get('/reservas', SESION_ADMIN)).map(aCita)

/** Las citas del paciente que inició sesión. */
export const obtenerMisCitas = async () => (await get('/reservas/mias', SESION_PACIENTE)).map(aCita)

export const crearCita = ({ medicoId, fecha, hora, observaciones }) =>
  conResultado(async () => ({
    cita: aCita(await post('/reservas', { medicoId: Number(medicoId), fecha, hora, observaciones }, SESION_PACIENTE)),
  }))

export const confirmarCita = (id) =>
  conResultado(async () => ({ cita: aCita(await put(`/reservas/${numeroCita(id)}/confirmar`, undefined, SESION_PACIENTE)) }))

export const cancelarCita = (id) =>
  conResultado(async () => ({ cita: aCita(await put(`/reservas/${numeroCita(id)}/cancelar`, undefined, SESION_PACIENTE)) }))

// ---------- Mensajes de contacto ----------

/** Mensajes recibidos (solo administrador). */
export const obtenerMensajes = async () => (await get('/consultas', SESION_ADMIN)).map(aMensaje)

export const crearMensaje = ({ paciente, email, telefono, asunto, motivo }) =>
  conResultado(async () => ({
    mensaje: aMensaje(
      await post('/consultas', { nombre: paciente, email, telefono, motivo: asunto, mensaje: motivo })
    ),
  }))

export const marcarMensajeRespondido = (id) =>
  conResultado(async () => ({
    mensaje: aMensaje(await put(`/consultas/${id}/responder`, undefined, SESION_ADMIN)),
  }))

// ---------- Usuarios y sesión del paciente ----------

/** Pacientes registrados (solo administrador). */
export const obtenerUsuarios = async () =>
  (await get('/pacientes', SESION_ADMIN)).filter((u) => u.rol === 'PACIENTE')

export const registrarUsuario = (u) =>
  conResultado(async () => {
    const r = await post('/acceso/registro', {
      rut: u.rut,
      nombre: u.nombre,
      apellidoPaterno: u.apellidoPaterno,
      apellidoMaterno: u.apellidoMaterno,
      email: u.email,
      telefono: u.telefono,
      fechaNacimiento: u.fechaNacimiento,
      nroDocumento: u.nroDocumento,
      seguro: u.seguro,
      genero: u.genero,
      region: u.region,
      direccion: u.direccion,
      ofertas: u.ofertas,
      password: u.password,
    })
    return { usuario: { id: r.id, rut: r.rut, nombre: r.nombre, email: r.email } }
  })

export const iniciarSesion = (rut, password) =>
  conResultado(async () => {
    const r = await post('/acceso/login', { identificador: rut, password })
    if (r.rol !== 'PACIENTE') throw new ErrorApi('RUT o contraseña incorrectos.', 401)
    const usuario = { id: r.id, rut: r.rut, nombre: r.nombre, email: r.email }
    guardarSesion(SESION_PACIENTE, { token: r.token, usuario })
    return { usuario }
  })

export const cerrarSesion = () => borrarSesion(SESION_PACIENTE)

export const obtenerUsuarioActual = () => leerSesion(SESION_PACIENTE)?.usuario ?? null


// ---------- Especialidades (CRUD del administrador) ----------

const aEspecialidad = (e) => ({ id: String(e.id), nombre: e.nombre })

export const obtenerEspecialidades = async () => (await get('/areas')).map(aEspecialidad)

export const crearEspecialidad = ({ nombre }) =>
  conResultado(async () => ({ especialidad: aEspecialidad(await post('/areas', { nombre }, SESION_ADMIN)) }))

export const editarEspecialidad = (id, { nombre }) =>
  conResultado(async () => ({ especialidad: aEspecialidad(await put(`/areas/${id}`, { nombre }, SESION_ADMIN)) }))

export const eliminarEspecialidad = (id) =>
  conResultado(async () => {
    await del(`/areas/${id}`, SESION_ADMIN)
    return {}
  })

// ---------- Médicos (CRUD del administrador) ----------

const cuerpoMedico = ({ nombre, especialidadId, precio, horaInicio, horaFin, duracion }) => ({
  nombre,
  especialidadId: Number(especialidadId),
  valorConsulta: Number(precio),
  horaInicio,
  horaFin,
  duracionMinutos: Number(duracion),
})

export const crearMedico = (m) =>
  conResultado(async () => ({ medico: aMedico(await post('/profesionales', cuerpoMedico(m), SESION_ADMIN)) }))

export const editarMedico = (id, m) =>
  conResultado(async () => ({ medico: aMedico(await put(`/profesionales/${id}`, cuerpoMedico(m), SESION_ADMIN)) }))

export const eliminarMedico = (id) =>
  conResultado(async () => {
    await del(`/profesionales/${id}`, SESION_ADMIN)
    return {}
  })

  
// ---------- Usuarios del sistema (CRUD del administrador) ----------

const aUsuario = (u) => ({
  id: String(u.id),
  rut: u.rut,
  nombre: u.nombre,
  apellidoPaterno: u.apellidoPaterno ?? '',
  apellidoMaterno: u.apellidoMaterno ?? '',
  email: u.email,
  telefono: u.telefono ?? '',
  fechaNacimiento: u.fechaNacimiento ?? '',
  rol: u.rol,
  activo: u.activo,
})

const vacioANulo = (texto) => (String(texto ?? '').trim() === '' ? null : String(texto).trim())

const cuerpoUsuario = (u) => ({
  rut: u.rut.trim().replace(/\./g, '').toUpperCase(),
  nombre: u.nombre.trim(),
  apellidoPaterno: vacioANulo(u.apellidoPaterno),
  apellidoMaterno: vacioANulo(u.apellidoMaterno),
  email: u.email.trim(),
  telefono: vacioANulo(u.telefono),
  fechaNacimiento: vacioANulo(u.fechaNacimiento),
  rol: u.rol,
  password: vacioANulo(u.password),
})

/** Todos los usuarios del sistema, administradores y pacientes (solo administrador). */
export const obtenerUsuariosSistema = async () => (await get('/pacientes', SESION_ADMIN)).map(aUsuario)

export const crearUsuarioSistema = (u) =>
  conResultado(async () => ({ usuario: aUsuario(await post('/pacientes', cuerpoUsuario(u), SESION_ADMIN)) }))

export const editarUsuarioSistema = (id, u) =>
  conResultado(async () => ({ usuario: aUsuario(await put(`/pacientes/${id}`, cuerpoUsuario(u), SESION_ADMIN)) }))

export const darDeBajaUsuario = (id) =>
  conResultado(async () => {
    await del(`/pacientes/${id}`, SESION_ADMIN)
    return {}
  })


// ---------- Pagos, boleta y devolución ----------

const aBoleta = (p) => ({
  numero: p.numeroBoleta,
  monto: p.monto,
  metodo: p.metodo,
  estado: p.estado,
  fechaPago: p.fechaPago,
  montoDevuelto: p.montoDevuelto,
  fechaDevolucion: p.fechaDevolucion,
})

export const METODOS_PAGO = [
  { valor: 'TARJETA', etiqueta: 'Tarjeta' },
  { valor: 'EFECTIVO', etiqueta: 'Efectivo' },
  { valor: 'TRANSFERENCIA', etiqueta: 'Transferencia' },
]

export const pagarCita = (id, metodo) =>
  conResultado(async () => ({
    boleta: aBoleta(await post(`/reservas/${numeroCita(id)}/pago`, { metodo }, SESION_PACIENTE)),
  }))

export const obtenerBoleta = (id) =>
  conResultado(async () => ({
    boleta: aBoleta(await get(`/reservas/${numeroCita(id)}/boleta`, SESION_PACIENTE)),
  }))

export const devolverCita = (id) =>
  conResultado(async () => ({
    boleta: aBoleta(await post(`/reservas/${numeroCita(id)}/devolucion`, undefined, SESION_PACIENTE)),
  }))