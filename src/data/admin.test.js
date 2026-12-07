import { describe, it, expect } from 'vitest'
import { cerrarSesionAdmin, iniciarSesionAdmin, obtenerAdminActual } from './admin'
import { iniciarSesion, registrarUsuario } from './db'

describe('sesión del administrador', () => {
  it('sin iniciar sesión no hay administrador actual', () => {
    expect(obtenerAdminActual()).toBeNull()
  })

  it('con correo y contraseña correctos inicia sesión y no entrega la contraseña', async () => {
    const r = await iniciarSesionAdmin('admin@duoc.cl', 'admin123')
    expect(r.ok).toBe(true)
    expect(r.admin).toEqual({ id: 1, nombre: 'Administrador', email: 'admin@duoc.cl' })
    expect(obtenerAdminActual()).toEqual(r.admin)
  })

  it('el correo no distingue mayúsculas ni espacios al borde', async () => {
    expect((await iniciarSesionAdmin('  ADMIN@duoc.cl ', 'admin123')).ok).toBe(true)
  })

  it('con datos incorrectos rechaza el ingreso y no crea sesión', async () => {
    expect(await iniciarSesionAdmin('admin@duoc.cl', 'otra')).toEqual({
      ok: false,
      error: 'Correo o contraseña incorrectos.',
    })
    expect((await iniciarSesionAdmin('otro@duoc.cl', 'admin123')).ok).toBe(false)
    expect(obtenerAdminActual()).toBeNull()
  })

  it('un paciente no puede entrar como administrador', async () => {
    await registrarUsuario({ nombre: 'Ana', rut: '12345678-5', email: 'ana@correo.cl', password: 'clave123' })
    await iniciarSesion('12345678-5', 'clave123')
    const r = await iniciarSesionAdmin('ana@correo.cl', 'clave123')
    expect(r.ok).toBe(false)
    expect(obtenerAdminActual()).toBeNull()
  })

  it('cerrar sesión elimina al administrador actual', async () => {
    await iniciarSesionAdmin('admin@duoc.cl', 'admin123')
    cerrarSesionAdmin()
    expect(obtenerAdminActual()).toBeNull()
  })

  it('una sesión guardada con datos dañados se ignora', () => {
    localStorage.setItem('st_sesion_admin', '{no es json')
    expect(obtenerAdminActual()).toBeNull()
    localStorage.setItem('st_sesion_admin', JSON.stringify('ADM999'))
    expect(obtenerAdminActual()).toBeNull()
  })
})