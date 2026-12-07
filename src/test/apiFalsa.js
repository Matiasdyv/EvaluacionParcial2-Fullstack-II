// API falsa en memoria para los tests: reemplaza a fetch y responde como el gateway
// (con los mismos alias que usa el frontend). Cada test parte con datos iniciales nuevos.
import { vi } from 'vitest'

let actual = null
/** Estado en memoria de la API falsa (para sembrar o revisar datos desde un test). */
export const estadoApi = () => actual

const medico = (id, nombre, espId, esp, inicio, fin, duracion) => ({
  id,
  nombre,
  valorConsulta: null,
  especialidad: { id: espId, nombre: esp },
  horaInicio: inicio,
  horaFin: fin,
  duracionMinutos: duracion,
  activo: true,
})

export function estadoInicial() {
  return {
    especialidades: [
      { id: 1, nombre: 'Medicina General' },
      { id: 2, nombre: 'Pediatría' },
      { id: 3, nombre: 'Ginecología' },
      { id: 4, nombre: 'Traumatología' },
      { id: 5, nombre: 'Dermatología' },
    ],
    medicos: [
      medico(1, 'Dra. María Pérez', 1, 'Medicina General', '08:00', '17:00', 20),
      medico(2, 'Dr. Juan López', 2, 'Pediatría', '09:00', '18:00', 25),
      medico(3, 'Dra. Ana González', 3, 'Ginecología', '08:00', '16:00', 30),
      medico(4, 'Dr. Carlos Soto', 4, 'Traumatología', '10:00', '19:00', 25),
      medico(5, 'Dra. Elena Rojas', 5, 'Dermatología', '09:00', '17:00', 20),
    ],
    usuarios: [
      {
        id: 1, rut: '11111111-1', nombre: 'Administrador', apellidoPaterno: null, apellidoMaterno: null,
        email: 'admin@duoc.cl', telefono: null, fechaNacimiento: null, rol: 'ADMIN', activo: true,
        password: 'admin123',
      },
    ],
    citas: [],
    pagos: [],
    mensajes: [],
    sig: { medico: 6, especialidad: 6, usuario: 2, cita: 1, pago: 1, mensaje: 1 },
  }
}

const resp = (estado, cuerpo) => ({
  ok: estado >= 200 && estado < 300,
  status: estado,
  json: async () => {
    if (cuerpo === undefined) throw new Error('sin cuerpo')
    return cuerpo
  },
})
const error = (estado, mensaje) => resp(estado, { estado, mensaje })

const usuarioDto = ({ password, ...resto }) => resto
const pagoDto = (p) => ({ ...p })
const citaDto = (est, c) => ({
  ...c,
  hora: `${c.hora}:00`,
  estadoPago: est.pagos.find((p) => p.citaId === c.id)?.estado ?? null,
})
const authDto = (u, token) => ({
  token, id: u.id, rut: u.rut, nombre: u.nombre, email: u.email, rol: u.rol,
})

const quien = (est, token) => {
  const id = Number(String(token ?? '').replace('tk-', ''))
  return est.usuarios.find((u) => u.id === id && u.activo) ?? null
}

function manejar(est, metodo, ruta, cuerpo, token) {
  const yo = quien(est, token)
  const exigir = (rol) => {
    if (!yo) return error(401, 'No autenticado')
    if (rol && yo.rol !== rol) return error(403, 'Acceso denegado')
    return null
  }
  let m

  // ---------- Acceso ----------
  if (metodo === 'POST' && ruta === '/acceso/login') {
    const id = String(cuerpo.identificador).trim()
    const u = est.usuarios.find(
      (x) => (id.includes('@') ? x.email.toLowerCase() === id.toLowerCase() : x.rut === id)
    )
    if (!u || !u.activo || u.password !== cuerpo.password) return error(401, 'RUT o contraseña incorrectos.')
    return resp(200, authDto(u, `tk-${u.id}`))
  }
  if (metodo === 'POST' && ruta === '/acceso/registro') {
    if (est.usuarios.some((u) => u.rut === cuerpo.rut)) return error(409, 'Ya existe una cuenta con ese RUT.')
    if (est.usuarios.some((u) => u.email.toLowerCase() === cuerpo.email.toLowerCase())) {
      return error(409, 'Ya existe una cuenta con ese correo.')
    }
    const u = { ...cuerpo, id: est.sig.usuario++, rol: 'PACIENTE', activo: true }
    est.usuarios.push(u)
    return resp(201, authDto(u, `tk-${u.id}`))
  }

  // ---------- Áreas (especialidades) ----------
  if (ruta === '/areas') {
    if (metodo === 'GET') return resp(200, est.especialidades)
    if (metodo === 'POST') {
      const falla = exigir('ADMIN')
      if (falla) return falla
      if (est.especialidades.some((e) => e.nombre.toLowerCase() === cuerpo.nombre.toLowerCase())) {
        return error(409, `Ya existe la especialidad: ${cuerpo.nombre}`)
      }
      const e = { id: est.sig.especialidad++, nombre: cuerpo.nombre }
      est.especialidades.push(e)
      return resp(201, e)
    }
  }
  if ((m = ruta.match(/^\/areas\/(\d+)$/))) {
    const falla = exigir('ADMIN')
    if (falla) return falla
    const e = est.especialidades.find((x) => x.id === Number(m[1]))
    if (!e) return error(404, 'Especialidad no encontrada')
    if (metodo === 'PUT') {
      e.nombre = cuerpo.nombre
      return resp(200, e)
    }
    if (metodo === 'DELETE') {
      if (est.medicos.some((x) => x.activo && x.especialidad.id === e.id)) {
        return error(409, 'No se puede eliminar: la especialidad tiene médicos activos')
      }
      est.especialidades = est.especialidades.filter((x) => x !== e)
      return resp(204)
    }
  }

  // ---------- Profesionales (médicos) ----------
  if (ruta === '/profesionales') {
    if (metodo === 'GET') return resp(200, est.medicos.filter((x) => x.activo))
    if (metodo === 'POST') {
      const falla = exigir('ADMIN')
      if (falla) return falla
      const esp = est.especialidades.find((e) => e.id === cuerpo.especialidadId)
      if (!esp) return error(404, 'Especialidad no encontrada')
      const x = {
        id: est.sig.medico++, nombre: cuerpo.nombre, valorConsulta: cuerpo.valorConsulta, especialidad: esp,
        horaInicio: cuerpo.horaInicio, horaFin: cuerpo.horaFin, duracionMinutos: cuerpo.duracionMinutos, activo: true,
      }
      est.medicos.push(x)
      return resp(201, x)
    }
  }
  if ((m = ruta.match(/^\/profesionales\/(\d+)\/valor-consulta$/)) && metodo === 'PUT') {
    const falla = exigir('ADMIN')
    if (falla) return falla
    const x = est.medicos.find((y) => y.id === Number(m[1]))
    if (!x) return error(404, 'Médico no encontrado')
    x.valorConsulta = cuerpo.valorConsulta
    return resp(200, x)
  }
  if ((m = ruta.match(/^\/profesionales\/(\d+)$/))) {
    const x = est.medicos.find((y) => y.id === Number(m[1]))
    if (metodo === 'GET') return x ? resp(200, x) : error(404, 'Médico no encontrado')
    const falla = exigir('ADMIN')
    if (falla) return falla
    if (!x) return error(404, 'Médico no encontrado')
    if (metodo === 'PUT') {
      const esp = est.especialidades.find((e) => e.id === cuerpo.especialidadId)
      if (!esp) return error(404, 'Especialidad no encontrada')
      Object.assign(x, {
        nombre: cuerpo.nombre, valorConsulta: cuerpo.valorConsulta, especialidad: esp,
        horaInicio: cuerpo.horaInicio, horaFin: cuerpo.horaFin, duracionMinutos: cuerpo.duracionMinutos,
      })
      return resp(200, x)
    }
    if (metodo === 'DELETE') {
      x.activo = false
      return resp(204)
    }
  }

  // ---------- Reservas (citas) ----------
  if (ruta === '/reservas' && metodo === 'GET') {
    const falla = exigir('ADMIN')
    if (falla) return falla
    return resp(200, est.citas.map((c) => citaDto(est, c)))
  }
  if (ruta === '/reservas/mias' && metodo === 'GET') {
    const falla = exigir()
    if (falla) return falla
    return resp(200, est.citas.filter((c) => c.pacienteId === yo.id).map((c) => citaDto(est, c)))
  }
  if (ruta === '/reservas' && metodo === 'POST') {
    const falla = exigir()
    if (falla) return falla
    const x = est.medicos.find((y) => y.id === cuerpo.medicoId)
    if (!x) return error(404, `Médico no encontrado: ${cuerpo.medicoId}`)
    if (cuerpo.fecha < new Date().toISOString().slice(0, 10)) {
      return resp(400, { mensaje: 'Datos inválidos', errores: { fecha: 'La fecha no puede ser pasada' } })
    }
    if (cuerpo.hora < x.horaInicio || cuerpo.hora >= x.horaFin) {
      return error(400, `${x.nombre} atiende de ${x.horaInicio} a ${x.horaFin}.`)
    }
    if (est.citas.some((c) => c.medicoId === x.id && c.fecha === cuerpo.fecha && c.hora === cuerpo.hora && c.estado !== 'CANCELADA')) {
      return error(409, 'Ese horario ya está reservado.')
    }
    const c = {
      id: est.sig.cita++, pacienteId: yo.id, paciente: yo.nombre, medicoId: x.id, medico: x.nombre,
      especialidad: x.especialidad.nombre, valorConsulta: x.valorConsulta ?? 0, fecha: cuerpo.fecha,
      hora: cuerpo.hora, observaciones: cuerpo.observaciones, estado: 'SOLICITADA',
    }
    est.citas.push(c)
    return resp(201, citaDto(est, c))
  }
  if ((m = ruta.match(/^\/reservas\/(\d+)(?:\/(\w+))?$/))) {
    const falla = exigir()
    if (falla) return falla
    const c = est.citas.find((x) => x.id === Number(m[1]))
    const accion = m[2]
    if (!c || (yo.rol !== 'ADMIN' && c.pacienteId !== yo.id)) return error(404, `Cita no encontrada: ${m[1]}`)
    const pago = est.pagos.find((p) => p.citaId === c.id)

    if (!accion && metodo === 'GET') return resp(200, citaDto(est, c))
    if (!accion && metodo === 'DELETE') {
      if (yo.rol !== 'ADMIN') return error(403, 'Acceso denegado')
      est.citas = est.citas.filter((x) => x !== c)
      return resp(204)
    }
    if (accion === 'estado' && metodo === 'PUT') {
      if (yo.rol !== 'ADMIN') return error(403, 'Acceso denegado')
      c.estado = cuerpo.estado
      return resp(200, citaDto(est, c))
    }
    if (accion === 'confirmar' && metodo === 'PUT') {
      if (c.estado !== 'SOLICITADA') return error(400, 'Solo se pueden confirmar citas solicitadas.')
      c.estado = 'CONFIRMADA'
      return resp(200, citaDto(est, c))
    }
    if (accion === 'cancelar' && metodo === 'PUT') {
      if (c.estado !== 'SOLICITADA' && c.estado !== 'CONFIRMADA') return error(400, 'Esta cita ya no se puede cancelar.')
      if (pago?.estado === 'PAGADO') return error(400, 'La cita está pagada: solicita la devolución para cancelarla.')
      c.estado = 'CANCELADA'
      return resp(200, citaDto(est, c))
    }
    if (accion === 'pago' && metodo === 'POST') {
      if (c.estado !== 'SOLICITADA' && c.estado !== 'CONFIRMADA') {
        return error(400, 'Solo se pueden pagar citas solicitadas o confirmadas.')
      }
      if (pago) return error(409, 'Esta cita ya fue pagada.')
      const p = {
        id: est.sig.pago++, citaId: c.id, monto: c.valorConsulta, metodo: cuerpo.metodo, estado: 'PAGADO',
        numeroBoleta: '', fechaPago: '2030-01-01T10:00:00', montoDevuelto: null, fechaDevolucion: null,
      }
      p.numeroBoleta = `B-${String(p.id).padStart(6, '0')}`
      est.pagos.push(p)
      c.estado = 'CONFIRMADA'
      return resp(201, pagoDto(p))
    }
    if (accion === 'boleta' && metodo === 'GET') {
      return pago ? resp(200, pagoDto(pago)) : error(404, 'La cita no tiene un pago registrado.')
    }
    if (accion === 'devolucion' && metodo === 'POST') {
      if (!pago) return error(400, 'La cita no tiene un pago que devolver.')
      if (pago.estado === 'DEVUELTO') return error(409, 'Este pago ya fue devuelto.')
      const faltan = new Date(`${c.fecha}T${c.hora}:00`).getTime() - Date.now()
      pago.montoDevuelto = faltan >= 24 * 3600 * 1000 ? pago.monto : Math.floor(pago.monto / 2)
      pago.fechaDevolucion = '2030-01-02T10:00:00'
      pago.estado = 'DEVUELTO'
      c.estado = 'CANCELADA'
      return resp(200, pagoDto(pago))
    }
  }

  // ---------- Consultas (mensajes de contacto) ----------
  if (ruta === '/consultas' && metodo === 'POST') {
    if (!cuerpo.nombre || !cuerpo.mensaje) {
      return resp(400, { mensaje: 'Datos inválidos', errores: { mensaje: 'El mensaje es obligatorio' } })
    }
    const x = { id: est.sig.mensaje++, ...cuerpo, estado: 'PENDIENTE', fecha: '2026-12-01T10:00:00' }
    est.mensajes.push(x)
    return resp(201, x)
  }
  if (ruta === '/consultas' && metodo === 'GET') {
    const falla = exigir('ADMIN')
    if (falla) return falla
    return resp(200, est.mensajes)
  }
  if ((m = ruta.match(/^\/consultas\/(\d+)\/responder$/)) && metodo === 'PUT') {
    const falla = exigir('ADMIN')
    if (falla) return falla
    const x = est.mensajes.find((y) => y.id === Number(m[1]))
    if (!x) return error(404, `Mensaje no encontrado: ${m[1]}`)
    x.estado = 'RESPONDIDO'
    return resp(200, x)
  }

  // ---------- Pacientes (usuarios del sistema) ----------
  if (ruta === '/pacientes') {
    const falla = exigir('ADMIN')
    if (falla) return falla
    if (metodo === 'GET') return resp(200, est.usuarios.map(usuarioDto))
    if (metodo === 'POST') {
      if (est.usuarios.some((u) => u.rut === cuerpo.rut)) return error(409, 'Ya existe una cuenta con ese RUT.')
      if (est.usuarios.some((u) => u.email.toLowerCase() === cuerpo.email.toLowerCase())) {
        return error(409, 'Ya existe una cuenta con ese correo.')
      }
      if (!cuerpo.password) return error(400, 'La contraseña es obligatoria al crear un usuario.')
      const u = { ...cuerpo, id: est.sig.usuario++, activo: true }
      est.usuarios.push(u)
      return resp(201, usuarioDto(u))
    }
  }
  if ((m = ruta.match(/^\/pacientes\/(\d+)$/))) {
    const falla = exigir('ADMIN')
    if (falla) return falla
    const u = est.usuarios.find((x) => x.id === Number(m[1]))
    if (!u) return error(404, `Usuario no encontrado: ${m[1]}`)
    if (metodo === 'GET') return resp(200, usuarioDto(u))
    if (metodo === 'PUT') {
      const { password, ...datos } = cuerpo
      Object.assign(u, datos)
      if (password) u.password = password
      return resp(200, usuarioDto(u))
    }
    if (metodo === 'DELETE') {
      if (u.id === yo.id) return error(400, 'No puedes dar de baja tu propia cuenta.')
      u.activo = false
      return resp(204)
    }
  }

  return error(404, `Ruta no encontrada: ${metodo} ${ruta}`)
}

/** Reemplaza fetch por la API falsa. Devuelve el estado en memoria para poder sembrar datos. */
export function instalarApiFalsa(estado = estadoInicial()) {
  actual = estado
  globalThis.fetch = vi.fn(async (url, opciones = {}) => {
    const ruta = new URL(url).pathname.replace(/^\/api\/v1/, '')
    const cuerpo = opciones.body ? JSON.parse(opciones.body) : undefined
    const token = (opciones.headers?.Authorization ?? '').replace('Bearer ', '')
    return manejar(actual, opciones.method ?? 'GET', ruta, cuerpo, token)
  })
  return actual
}

/** Hace que fetch falle como si no hubiera conexión con el servidor. */
export function simularServidorCaido() {
  globalThis.fetch = vi.fn(async () => {
    throw new TypeError('Failed to fetch')
  })
}