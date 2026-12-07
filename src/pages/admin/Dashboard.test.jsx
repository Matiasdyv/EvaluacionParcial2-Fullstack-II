import { describe, it, expect, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import App from '../../App'
import { actualizarMedico, crearCita, crearMensaje, obtenerUsuarios } from '../../data/db'
import { entrarComoAdmin, entrarComoPaciente } from '../../test/sesion'

const abrir = () =>
  render(
    <MemoryRouter initialEntries={['/admin']}>
      <App />
    </MemoryRouter>
  )

// Busca la tarjeta del resumen (el menú también tiene enlaces "Médicos" y "Usuarios", por eso se filtra por .card).
const tarjetaResumen = (titulo) =>
  screen.queryAllByText(titulo).find((el) => el.closest('.card'))?.closest('.card')

describe('Dashboard del administrador', () => {
  beforeEach(async () => {
    await entrarComoAdmin()
  })

  it('saluda al administrador y ofrece ver los reportes', async () => {
    abrir()
    expect(await screen.findByRole('heading', { name: '¡Hola, Administrador!' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Ver reportes' })).toHaveAttribute('href', '/admin/informes')
  })

  it('resume médicos, pacientes, citas y mensajes pendientes', async () => {
    await entrarComoPaciente()
    await crearCita({ medicoId: '2', fecha: '2099-01-01', hora: '10:00', observaciones: 'x' })
    await crearCita({ medicoId: '2', fecha: '2099-01-02', hora: '10:00', observaciones: 'x' })
    const mensaje = { paciente: 'Ana', email: 'ana@correo.cl', telefono: '', asunto: 'Hola', motivo: 'Consulta' }
    await crearMensaje(mensaje)
    await crearMensaje(mensaje)
    const usuarios = (await obtenerUsuarios()).length

    abrir()
    await waitFor(() => {
      expect(tarjetaResumen('Médicos')).toHaveTextContent('5Médicos')
      expect(tarjetaResumen('Pacientes registrados')).toHaveTextContent(`${usuarios}Pacientes registrados`)
      expect(tarjetaResumen('Citas')).toHaveTextContent('2Citas')
      expect(tarjetaResumen('Mensajes pendientes')).toHaveTextContent('2Mensajes pendientes')
    })
  })

  it('muestra una tarjeta por médico y su valor de consulta', async () => {
    await actualizarMedico('2', { precio: 20000 })
    abrir()
    expect(await screen.findByText('Dra. Elena Rojas')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Especialidades y médicos' })).toBeInTheDocument()
    expect(screen.getAllByText(/Valor consulta: sin definir/)).toHaveLength(4)
    expect(screen.getByText(/Valor consulta: \$20\.000/)).toBeInTheDocument()
  })
})