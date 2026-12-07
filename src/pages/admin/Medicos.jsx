import { useState } from 'react'
import { Alert, Button, Modal, Table } from 'react-bootstrap'
import CampoFormulario from '../../components/CampoFormulario'
import ConfirmarModal from '../../components/ConfirmarModal'
import {
  crearMedico,
  editarMedico,
  eliminarMedico,
  obtenerEspecialidades,
  obtenerMedicos,
} from '../../data/db'
import { useDatos } from '../../hooks/useDatos'
import { formatearPesos } from '../../utils/formato'
import { validarMedico } from '../../utils/validacionesAdmin'

const FORMULARIO_VACIO = {
  nombre: '',
  especialidadId: '',
  precio: '',
  horaInicio: '08:00',
  horaFin: '17:00',
  duracion: '20',
}

function Medicos() {
  const { datos: medicos, error: errorCarga, recargar } = useDatos(obtenerMedicos, [])
  const { datos: especialidades } = useDatos(obtenerEspecialidades, [])

  // formulario: null = cerrado; si está abierto, "id" es null al crear o el id del médico al editar.
  const [formulario, setFormulario] = useState(null)
  const [valores, setValores] = useState(FORMULARIO_VACIO)
  const [errores, setErrores] = useState({})
  const [errorServidor, setErrorServidor] = useState('')
  const [aEliminar, setAEliminar] = useState(null)
  const [aviso, setAviso] = useState('')
  const [errorAccion, setErrorAccion] = useState('')

  const abrirNuevo = () => {
    setAviso('')
    setErrorAccion('')
    setValores(FORMULARIO_VACIO)
    setErrores({})
    setErrorServidor('')
    setFormulario({ id: null })
  }

  const abrirEdicion = (m) => {
    setAviso('')
    setErrorAccion('')
    setValores({
      nombre: m.nombre,
      especialidadId: m.especialidadId,
      precio: m.precio === undefined ? '' : String(m.precio),
      horaInicio: m.horaInicio ?? '',
      horaFin: m.horaFin ?? '',
      duracion: m.duracion === undefined ? '' : String(m.duracion),
    })
    setErrores({})
    setErrorServidor('')
    setFormulario({ id: m.id })
  }

  const cambiar = (campo) => (e) => {
    setValores({ ...valores, [campo]: e.target.value })
    setErrores({ ...errores, [campo]: '' })
    setErrorServidor('')
  }

  const guardar = async (e) => {
    e.preventDefault()
    const nuevosErrores = validarMedico(valores)
    if (Object.keys(nuevosErrores).length > 0) {
      setErrores(nuevosErrores)
      return
    }
    const datos = { ...valores, nombre: valores.nombre.trim() }
    const resultado =
      formulario.id === null ? await crearMedico(datos) : await editarMedico(formulario.id, datos)
    if (!resultado.ok) {
      setErrorServidor(resultado.error)
      return
    }
    setFormulario(null)
    await recargar()
    setAviso(
      formulario.id === null
        ? `Médico "${resultado.medico.nombre}" creado.`
        : `Médico "${resultado.medico.nombre}" actualizado.`
    )
  }

  const confirmarEliminar = async () => {
    const medico = aEliminar
    setAEliminar(null)
    setAviso('')
    setErrorAccion('')
    const resultado = await eliminarMedico(medico.id)
    if (!resultado.ok) {
      setErrorAccion(resultado.error)
      return
    }
    await recargar()
    setAviso(`Médico "${medico.nombre}" dado de baja.`)
  }

  return (
    <div>
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
        <h1 className="mb-0">Médicos</h1>
        <Button onClick={abrirNuevo}>Nuevo médico</Button>
      </div>
      <p>Crea, modifica o da de baja a los médicos del centro.</p>

      {errorCarga && <Alert variant="danger">{errorCarga}</Alert>}
      {errorAccion && <Alert variant="danger">{errorAccion}</Alert>}
      {aviso && <Alert variant="success" role="status">{aviso}</Alert>}

      <Table responsive hover>
        <thead>
          <tr>
            <th>Nombre</th>
            <th>Especialidad</th>
            <th>Horario</th>
            <th>Duración</th>
            <th>Valor consulta</th>
            <th className="text-end">Acciones</th>
          </tr>
        </thead>
        <tbody>
          {medicos.map((m) => (
            <tr key={m.id}>
              <td>{m.nombre}</td>
              <td>{m.especialidad}</td>
              <td>{m.horaInicio} - {m.horaFin}</td>
              <td>{m.duracion} min</td>
              <td>{m.precio === undefined ? 'Sin definir' : formatearPesos(m.precio)}</td>
              <td className="text-end">
                <Button
                  size="sm"
                  variant="outline-primary"
                  className="me-2"
                  aria-label={`Editar ${m.nombre}`}
                  onClick={() => abrirEdicion(m)}
                >
                  Editar
                </Button>
                <Button
                  size="sm"
                  variant="outline-danger"
                  aria-label={`Dar de baja a ${m.nombre}`}
                  onClick={() => setAEliminar(m)}
                >
                  Dar de baja
                </Button>
              </td>
            </tr>
          ))}
        </tbody>
      </Table>

      <Modal show={formulario !== null} onHide={() => setFormulario(null)} centered>
        <Modal.Header closeButton>
          <Modal.Title>{formulario?.id === null ? 'Nuevo médico' : 'Editar médico'}</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {errorServidor && <Alert variant="danger">{errorServidor}</Alert>}
          <form id="form-medico" onSubmit={guardar} noValidate>
            <CampoFormulario
              id="nombre"
              etiqueta="Nombre"
              value={valores.nombre}
              onChange={cambiar('nombre')}
              error={errores.nombre}
            />
            <CampoFormulario
              id="especialidadId"
              etiqueta="Especialidad"
              tipo="select"
              value={valores.especialidadId}
              onChange={cambiar('especialidadId')}
              error={errores.especialidadId}
            >
              <option value="">Selecciona una especialidad</option>
              {especialidades.map((esp) => (
                <option key={esp.id} value={esp.id}>{esp.nombre}</option>
              ))}
            </CampoFormulario>
            <CampoFormulario
              id="precio"
              etiqueta="Valor de la consulta ($)"
              type="number"
              value={valores.precio}
              onChange={cambiar('precio')}
              error={errores.precio}
            />
            <CampoFormulario
              id="horaInicio"
              etiqueta="Hora de inicio"
              type="time"
              value={valores.horaInicio}
              onChange={cambiar('horaInicio')}
              error={errores.horaInicio}
            />
            <CampoFormulario
              id="horaFin"
              etiqueta="Hora de término"
              type="time"
              value={valores.horaFin}
              onChange={cambiar('horaFin')}
              error={errores.horaFin}
            />
            <CampoFormulario
              id="duracion"
              etiqueta="Duración de cada consulta (minutos)"
              type="number"
              value={valores.duracion}
              onChange={cambiar('duracion')}
              error={errores.duracion}
            />
          </form>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setFormulario(null)}>Cancelar</Button>
          <Button type="submit" form="form-medico">Guardar</Button>
        </Modal.Footer>
      </Modal>

      <ConfirmarModal
        mostrar={aEliminar !== null}
        titulo="Dar de baja a un médico"
        mensaje={`¿Seguro que quieres dar de baja a ${aEliminar?.nombre}? Dejará de aparecer para agendar citas.`}
        textoConfirmar="Dar de baja"
        onConfirmar={confirmarEliminar}
        onCancelar={() => setAEliminar(null)}
      />
    </div>
  )
}

export default Medicos