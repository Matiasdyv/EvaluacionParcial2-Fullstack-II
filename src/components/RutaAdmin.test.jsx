import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import App from '../App'
import { entrarComoAdmin, entrarComoPaciente } from '../test/sesion'

const abrir = (ruta) =>
  render(
    <MemoryRouter initialEntries={[ruta]}>
      <App />
    </MemoryRouter>
  )

describe('RutaAdmin', () => {
  it.each(['/admin', '/admin/contactos', '/admin/costos', '/admin/informes'])(
    'sin sesión de administrador, %s lleva al login',
    (ruta) => {
      abrir(ruta)
      expect(screen.getByRole('heading', { name: 'Panel administrador' })).toBeInTheDocument()
    }
  )

  it('una sesión de paciente no da acceso al área de administración', async () => {
    await entrarComoPaciente()
    abrir('/admin')
    expect(screen.getByRole('heading', { name: 'Panel administrador' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: /Hola, Administrador/ })).not.toBeInTheDocument()
  })

  it('con sesión de administrador muestra el menú y la página pedida', async () => {
    await entrarComoAdmin()
    abrir('/admin/costos')
    const menu = screen.getByRole('navigation', { name: 'Menú de administración' })
    expect(menu).toHaveTextContent('Panel')
    expect(menu).toHaveTextContent('Contacto paciente / doctor')
    expect(menu).toHaveTextContent('Informes')
    expect(menu).toHaveTextContent('Costos')
    expect(menu).toHaveTextContent('Especialidades')
    expect(menu).toHaveTextContent('Médicos')
    expect(menu).toHaveTextContent('Usuarios')
    expect(await screen.findByRole('heading', { name: 'Modificar costos' })).toBeInTheDocument()
  })

  it('el menú de administración permite pasar de una página a otra', async () => {
    const user = userEvent.setup()
    await entrarComoAdmin()
    abrir('/admin')
    const menu = screen.getByRole('navigation', { name: 'Menú de administración' })
    await user.click(menu.querySelector('a[href="/admin/informes"]'))
    expect(await screen.findByRole('heading', { name: 'Generar informes' })).toBeInTheDocument()
    await user.click(menu.querySelector('a[href="/admin/contactos"]'))
    expect(await screen.findByRole('heading', { name: 'Registro de contacto paciente / doctor' })).toBeInTheDocument()
  })

  it('cerrar sesión devuelve al login y vuelve a bloquear el panel', async () => {
    const user = userEvent.setup()
    await entrarComoAdmin()
    abrir('/admin')
    await user.click(screen.getByRole('button', { name: 'Cerrar sesión de administrador' }))
    expect(screen.getByRole('heading', { name: 'Panel administrador' })).toBeInTheDocument()
    expect(localStorage.getItem('st_sesion_admin')).toBeNull()
  })

  it('el menú superior ofrece "Administrador" y, con sesión, "Administración"', async () => {
    const { unmount } = abrir('/')
    expect(screen.getByRole('link', { name: 'Administrador' })).toHaveAttribute('href', '/admin/login')
    unmount()

    await entrarComoAdmin()
    abrir('/')
    expect(screen.getByRole('link', { name: 'Administración' })).toHaveAttribute('href', '/admin')
  })
})