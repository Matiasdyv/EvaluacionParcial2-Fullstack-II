import { describe, it, expect, beforeEach } from 'vitest'
import { estadoApi, simularServidorCaido } from '../test/apiFalsa'
import { iniciarSesionAdmin, obtenerAdminActual } from './admin'
import {
  actualizarMedico,
  cancelarCita,
  cerrarSesion,
  confirmarCita,
  crearCita,
  crearEspecialidad,
  crearMedico,
  crearMensaje,
  crearUsuarioSistema,
  darDeBajaUsuario,
  devolverCita,
  editarEspecialidad,
  editarMedico,
  eliminarEspecialidad,
  eliminarMedico,
  iniciarSesion,
  marcarMensajeRespondido,
  obtenerBoleta,
  obtenerCitas,
  obtenerEspecialidades,
  obtenerMedicos,
  obtenerMensajes,
  obtenerMisCitas,
  obtenerUsuarioActual,
  obtenerUsuariosSistema,
  pagarCita,
  registrarUsuario,
} from './db'

const USUARIO = { nombre: 'Ana', rut: '12345678-5', email: 'ana@correo.cl', password: 'clave123' }
const CITA = { medicoId: '2', fecha: '2099-12-31', hora: '10:00', observaciones: 'Control' }

const entrarComoPaciente = async () => {
  await registrarUsuario(USUARIO)
  await iniciarSesion(USUARIO.rut, USUARIO.password)
}
const entrarComoAdmin = () => iniciarSesionAdmin('admin@duoc.cl', 'admin123')

describe('db.js - médicos y especialidades', () => {
  it('trae los 5 médicos y los convierte al formato de la interfaz', async () => {
    const medicos = await obtenerMedicos()
    expect(medicos).toHaveLength(5)
    expect(medicos[1]).toMatchObject({
      id: '2',
      nombre: 'Dr. Juan López',
      especialidad: 'Pediatría',
      especialidadId: '2',
      horaInicio: '09:00',
      duracion: 25,
    })
    expect(medicos[1].precio).toBeUndefined()
  })

  it('usa el alias "profesionales" del gateway y nunca el nombre real "medicos"', async () => {
    await obtenerMedicos()
    const url = globalThis.fetch.mock.calls[0][0]
    expect(url).toContain('/api/v1/profesionales')
    expect(url).not.toContain('/medicos')
  })

  it('el administrador actualiza el valor de la consulta', async () => {
    await entrarComoAdmin()
    const r = await actualizarMedico('1', { precio: 25000 })
    expect(r.ok).toBe(true)
    expect(r.medico.precio).toBe(25000)
  })

  it('sin sesión de administrador no puede cambiar el valor', async () => {
    const r = await actualizarMedico('1', { precio: 25000 })
    expect(r.ok).toBe(false)
    expect(r.estado).toBe(401)
  })

  it('crea, edita y da de baja a un médico (POST, PUT y DELETE)', async () => {
    await entrarComoAdmin()
    const datos = { nombre: 'Dr. Pablo Mena', especialidadId: '1', precio: 30000, horaInicio: '08:00', horaFin: '14:00', duracion: 30 }

    const creado = await crearMedico(datos)
    expect(creado.ok).toBe(true)
    expect(await obtenerMedicos()).toHaveLength(6)

    const editado = await editarMedico(creado.medico.id, { ...datos, duracion: 45 })
    expect(editado.medico.duracion).toBe(45)

    expect((await eliminarMedico(creado.medico.id)).ok).toBe(true)
    expect(await obtenerMedicos()).toHaveLength(5)
  })

  it('crea, edita y elimina una especialidad', async () => {
    await entrarComoAdmin()
    const creada = await crearEspecialidad({ nombre: 'Cardiología' })
    expect(creada.ok).toBe(true)
    expect(await obtenerEspecialidades()).toHaveLength(6)

    const editada = await editarEspecialidad(creada.especialidad.id, { nombre: 'Cardiología Adultos' })
    expect(editada.especialidad.nombre).toBe('Cardiología Adultos')

    expect((await eliminarEspecialidad(creada.especialidad.id)).ok).toBe(true)
    expect(await obtenerEspecialidades()).toHaveLength(5)
  })

  it('no permite eliminar una especialidad que tiene médicos activos', async () => {
    await entrarComoAdmin()
    const r = await eliminarEspecialidad('2')
    expect(r.ok).toBe(false)
    expect(r.error).toBe('No se puede eliminar: la especialidad tiene médicos activos')
  })
})

describe('db.js - citas, pagos y devoluciones', () => {
  beforeEach(entrarComoPaciente)

  it('crea una cita con estado Solicitada y código ST-', async () => {
    const r = await crearCita(CITA)
    expect(r.ok).toBe(true)
    expect(r.cita.estado).toBe('Solicitada')
    expect(r.cita.id).toBe('ST-000001')
    expect(r.cita.medico).toBe('Dr. Juan López')
  })

  it('rechaza una doble reserva del mismo horario', async () => {
    await crearCita(CITA)
    const segunda = await crearCita(CITA)
    expect(segunda.ok).toBe(false)
    expect(segunda.error).toBe('Ese horario ya está reservado.')
  })

  it('rechaza una hora fuera del horario del médico', async () => {
    const r = await crearCita({ ...CITA, hora: '07:00' })
    expect(r.ok).toBe(false)
    expect(r.error).toContain('atiende de 09:00 a 18:00')
  })

  it('libera el horario al cancelar la cita', async () => {
    const { cita } = await crearCita(CITA)
    expect((await cancelarCita(cita.id)).cita.estado).toBe('Cancelada')
    expect((await crearCita(CITA)).ok).toBe(true)
  })

  it('confirma una cita y la lista entre "mis citas"', async () => {
    const { cita } = await crearCita(CITA)
    expect((await confirmarCita(cita.id)).cita.estado).toBe('Confirmada')
    const mias = await obtenerMisCitas()
    expect(mias).toHaveLength(1)
    expect(mias[0].estado).toBe('Confirmada')
  })

  it('paga una cita y obtiene la boleta', async () => {
    const { cita } = await crearCita(CITA)
    const pago = await pagarCita(cita.id, 'TARJETA')
    expect(pago.ok).toBe(true)
    expect(pago.boleta.numero).toBe('B-000001')
    expect((await obtenerBoleta(cita.id)).boleta.estado).toBe('PAGADO')
    expect((await obtenerMisCitas())[0].pago).toBe('PAGADO')
  })

  it('no permite pagar dos veces la misma cita', async () => {
    const { cita } = await crearCita(CITA)
    await pagarCita(cita.id, 'TARJETA')
    const r = await pagarCita(cita.id, 'EFECTIVO')
    expect(r.ok).toBe(false)
    expect(r.error).toBe('Esta cita ya fue pagada.')
  })

  it('no permite cancelar una cita pagada: hay que pedir la devolución', async () => {
    const { cita } = await crearCita(CITA)
    await pagarCita(cita.id, 'TARJETA')
    const r = await cancelarCita(cita.id)
    expect(r.ok).toBe(false)
    expect(r.error).toContain('solicita la devolución')
  })

  it('devuelve el 100% del pago cuando faltan más de 24 horas', async () => {
    estadoApi().medicos[1].valorConsulta = 30000
    const { cita } = await crearCita(CITA)
    await pagarCita(cita.id, 'TARJETA')
    const r = await devolverCita(cita.id)
    expect(r.ok).toBe(true)
    expect(r.boleta.estado).toBe('DEVUELTO')
    expect(r.boleta.montoDevuelto).toBe(30000)
    expect((await obtenerMisCitas())[0].estado).toBe('Cancelada')
  })

  it('devolver una cita sin pago da error', async () => {
    const { cita } = await crearCita(CITA)
    const r = await devolverCita(cita.id)
    expect(r.ok).toBe(false)
    expect(r.error).toBe('La cita no tiene un pago que devolver.')
  })

  it('un administrador ve las citas de todos', async () => {
    await crearCita(CITA)
    await entrarComoAdmin()
    expect(await obtenerCitas()).toHaveLength(1)
  })
})

describe('db.js - mensajes de contacto', () => {
  const MENSAJE = { paciente: 'Ana', email: 'ana@correo.cl', telefono: '', asunto: 'Consulta', motivo: 'Necesito información' }

  it('crea un mensaje Pendiente sin necesidad de sesión', async () => {
    const r = await crearMensaje(MENSAJE)
    expect(r.ok).toBe(true)
    expect(r.mensaje.estado).toBe('Pendiente')
    expect(r.mensaje.paciente).toBe('Ana')
  })

  it('el administrador ve los mensajes y los marca como respondidos', async () => {
    await crearMensaje(MENSAJE)
    await entrarComoAdmin()
    const mensajes = await obtenerMensajes()
    expect(mensajes).toHaveLength(1)
    expect(mensajes[0].fecha).toBe('01/12/2026')

    const r = await marcarMensajeRespondido(mensajes[0].id)
    expect(r.mensaje.estado).toBe('Respondido')
  })

  it('sin sesión de administrador no se pueden leer los mensajes', async () => {
    await expect(obtenerMensajes()).rejects.toThrow()
  })
})

describe('db.js - usuarios y sesión', () => {
  it('registra un usuario nuevo', async () => {
    const r = await registrarUsuario(USUARIO)
    expect(r.ok).toBe(true)
    expect(r.usuario.nombre).toBe('Ana')
  })

  it('rechaza un RUT repetido', async () => {
    await registrarUsuario(USUARIO)
    const r = await registrarUsuario({ ...USUARIO, email: 'otro@correo.cl' })
    expect(r.ok).toBe(false)
    expect(r.error).toBe('Ya existe una cuenta con ese RUT.')
  })

  it('rechaza un correo repetido aunque cambien las mayúsculas', async () => {
    await registrarUsuario(USUARIO)
    const r = await registrarUsuario({ ...USUARIO, rut: '22222222-2', email: 'ANA@correo.cl' })
    expect(r.ok).toBe(false)
    expect(r.error).toBe('Ya existe una cuenta con ese correo.')
  })

  it('inicia sesión con credenciales correctas y guarda la sesión con su token', async () => {
    await registrarUsuario(USUARIO)
    const r = await iniciarSesion('12345678-5', 'clave123')
    expect(r.ok).toBe(true)
    expect(obtenerUsuarioActual().nombre).toBe('Ana')
    expect(JSON.parse(localStorage.getItem('st_sesion')).token).toMatch(/^tk-/)
  })

  it('no inicia sesión con una contraseña incorrecta', async () => {
    await registrarUsuario(USUARIO)
    const r = await iniciarSesion('12345678-5', 'otraclave')
    expect(r.ok).toBe(false)
    expect(obtenerUsuarioActual()).toBeNull()
  })

  it('una cuenta de administrador no entra por el acceso de pacientes', async () => {
    const r = await iniciarSesion('admin@duoc.cl', 'admin123')
    expect(r.ok).toBe(false)
    expect(obtenerUsuarioActual()).toBeNull()
  })

  it('cerrar sesión borra la sesión guardada', async () => {
    await entrarComoPaciente()
    cerrarSesion()
    expect(obtenerUsuarioActual()).toBeNull()
  })

  it('si la sesión guardada está dañada, no hay usuario actual', () => {
    localStorage.setItem('st_sesion', 'esto-no-es-json')
    expect(obtenerUsuarioActual()).toBeNull()
  })

  it('el administrador crea, edita y da de baja a un usuario del sistema', async () => {
    await entrarComoAdmin()
    const datos = { rut: '22222222-2', nombre: 'Luis', apellidoPaterno: '', apellidoMaterno: '', email: 'luis@correo.cl', telefono: '', fechaNacimiento: '', rol: 'PACIENTE', password: 'clave123' }

    const creado = await crearUsuarioSistema(datos)
    expect(creado.ok).toBe(true)
    expect(await obtenerUsuariosSistema()).toHaveLength(2)

    const baja = await darDeBajaUsuario(creado.usuario.id)
    expect(baja.ok).toBe(true)
    expect((await obtenerUsuariosSistema()).find((u) => u.id === creado.usuario.id).activo).toBe(false)
  })

  it('un administrador no puede darse de baja a sí mismo', async () => {
    await entrarComoAdmin()
    const r = await darDeBajaUsuario('1')
    expect(r.ok).toBe(false)
    expect(r.error).toBe('No puedes dar de baja tu propia cuenta.')
  })
})

describe('db.js - errores de comunicación', () => {
  it('si el servidor no responde, la acción devuelve un mensaje claro', async () => {
    simularServidorCaido()
    const r = await registrarUsuario(USUARIO)
    expect(r.ok).toBe(false)
    expect(r.error).toBe('No se pudo conectar con el servidor. Intenta nuevamente.')
  })

  it('un token vencido (401) se descarta de la sesión guardada', async () => {
    await entrarComoAdmin()
    expect(obtenerAdminActual()).not.toBeNull()
    estadoApi().usuarios[0].activo = false // el servidor ya no reconoce al administrador
    const r = await crearEspecialidad({ nombre: 'Otra' })
    expect(r.ok).toBe(false)
    expect(r.estado).toBe(401)
    expect(obtenerAdminActual()).toBeNull()
  })
})