import { useState } from 'react'
import { Alert, Button, Form, InputGroup, Table } from 'react-bootstrap'
import ConfirmarModal from '../../components/ConfirmarModal'
import {
  crearEspecialidad,
  editarEspecialidad,
  eliminarEspecialidad,
  obtenerEspecialidades,
} from '../../data/db'
import { useDatos } from '../../hooks/useDatos'
import { validarNombreEspecialidad } from '../../utils/validacionesAdmin'

function Especialidades() {
  const { datos: especialidades, error: errorCarga, recargar } = useDatos(obtenerEspecialidades, [])
  const [nombreNuevo, setNombreNuevo] = useState('')
  const [errorNuevo, setErrorNuevo] = useState('')
  const [editando, setEditando] = useState(null) // { id, nombre } de la fila en edición
  const [errorEdicion, setErrorEdicion] = useState('')
  const [aEliminar, setAEliminar] = useState(null)
  const [aviso, setAviso] = useState('')
  const [errorAccion, setErrorAccion] = useState('')

  const limpiarMensajes = () => {
    setAviso('')
    setErrorAccion('')
  }

  const crear = async (e) => {
    e.preventDefault()
    limpiarMensajes()
    const error = validarNombreEspecialidad(nombreNuevo)
    if (error) {
      setErrorNuevo(error)
      return
    }
    const resultado = await crearEspecialidad({ nombre: nombreNuevo.trim() })
    if (!resultado.ok) {
      setErrorNuevo(resultado.error)
      return
    }
    setNombreNuevo('')
    setErrorNuevo('')
    await recargar()
    setAviso(`Especialidad "${resultado.especialidad.nombre}" creada.`)
  }

  const guardarEdicion = async () => {
    limpiarMensajes()
    const error = validarNombreEspecialidad(editando.nombre)
    if (error) {
      setErrorEdicion(error)
      return
    }
    const resultado = await editarEspecialidad(editando.id, { nombre: editando.nombre.trim() })
    if (!resultado.ok) {
      setErrorEdicion(resultado.error)
      return
    }
    setEditando(null)
    setErrorEdicion('')
    await recargar()
    setAviso(`Especialidad actualizada a "${resultado.especialidad.nombre}".`)
  }

  const confirmarEliminar = async () => {
    limpiarMensajes()
    const especialidad = aEliminar
    setAEliminar(null)
    const resultado = await eliminarEspecialidad(especialidad.id)
    if (!resultado.ok) {
      setErrorAccion(resultado.error)
      return
    }
    await recargar()
    setAviso(`Especialidad "${especialidad.nombre}" eliminada.`)
  }

  return (
    <div>
      <h1>Especialidades</h1>
      <p>Crea, modifica o elimina las especialidades médicas del centro.</p>

      {errorCarga && <Alert variant="danger">{errorCarga}</Alert>}
      {errorAccion && <Alert variant="danger">{errorAccion}</Alert>}
      {aviso && <Alert variant="success" role="status">{aviso}</Alert>}

      <Form onSubmit={crear} noValidate className="mb-4">
        <Form.Label htmlFor="nombre-nueva">Nueva especialidad</Form.Label>
        <InputGroup hasValidation>
          <Form.Control
            id="nombre-nueva"
            placeholder="Ej: Cardiología"
            value={nombreNuevo}
            onChange={(e) => {
              setNombreNuevo(e.target.value)
              setErrorNuevo('')
            }}
            isInvalid={!!errorNuevo}
          />
          <Button type="submit">Agregar</Button>
          <Form.Control.Feedback type="invalid">{errorNuevo}</Form.Control.Feedback>
        </InputGroup>
      </Form>

      <Table responsive hover>
        <thead>
          <tr>
            <th>Id</th>
            <th>Nombre</th>
            <th className="text-end">Acciones</th>
          </tr>
        </thead>
        <tbody>
          {especialidades.map((e) => (
            <tr key={e.id}>
              <td>{e.id}</td>
              <td>
                {editando?.id === e.id ? (
                  <InputGroup hasValidation>
                    <Form.Control
                      aria-label={`Nuevo nombre para ${e.nombre}`}
                      value={editando.nombre}
                      onChange={(ev) => {
                        setEditando({ ...editando, nombre: ev.target.value })
                        setErrorEdicion('')
                      }}
                      isInvalid={!!errorEdicion}
                    />
                    <Form.Control.Feedback type="invalid">{errorEdicion}</Form.Control.Feedback>
                  </InputGroup>
                ) : (
                  e.nombre
                )}
              </td>
              <td className="text-end">
                {editando?.id === e.id ? (
                  <>
                    <Button size="sm" className="me-2" onClick={guardarEdicion}>Guardar</Button>
                    <Button
                      size="sm"
                      variant="outline-secondary"
                      onClick={() => {
                        setEditando(null)
                        setErrorEdicion('')
                      }}
                    >
                      Cancelar
                    </Button>
                  </>
                ) : (
                  <>
                    <Button
                      size="sm"
                      variant="outline-primary"
                      className="me-2"
                      aria-label={`Editar ${e.nombre}`}
                      onClick={() => {
                        limpiarMensajes()
                        setEditando({ id: e.id, nombre: e.nombre })
                      }}
                    >
                      Editar
                    </Button>
                    <Button
                      size="sm"
                      variant="outline-danger"
                      aria-label={`Eliminar ${e.nombre}`}
                      onClick={() => setAEliminar(e)}
                    >
                      Eliminar
                    </Button>
                  </>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </Table>

      <ConfirmarModal
        mostrar={aEliminar !== null}
        titulo="Eliminar especialidad"
        mensaje={`¿Seguro que quieres eliminar la especialidad "${aEliminar?.nombre}"?`}
        onConfirmar={confirmarEliminar}
        onCancelar={() => setAEliminar(null)}
      />
    </div>
  )
}

export default Especialidades