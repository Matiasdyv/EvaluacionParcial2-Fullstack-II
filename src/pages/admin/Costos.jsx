import { useState } from 'react'
import { Alert, Button, Col, Form, InputGroup, ListGroup, Row } from 'react-bootstrap'
import { actualizarMedico, obtenerMedicos } from '../../data/db'
import { useDatos } from '../../hooks/useDatos'
import { formatearPesos } from '../../utils/formato'
import { validarPrecio } from '../../utils/validacionesAdmin'

function Costos() {
  const { datos: medicos, error: errorCarga, recargar } = useDatos(obtenerMedicos, [])
  // Lo que el administrador escribió en cada fila (texto), indexado por id del médico.
  // Mientras no escriba nada, la fila muestra el valor guardado.
  const [editados, setEditados] = useState({})
  const [errores, setErrores] = useState({})
  const [aviso, setAviso] = useState('')

  const textoDe = (m) => editados[m.id] ?? (m.precio === undefined ? '' : String(m.precio))

  const cambiar = (id, texto) => {
    setEditados({ ...editados, [id]: texto })
    setErrores({ ...errores, [id]: '' })
    setAviso('')
  }

  const guardar = async (medico) => {
    const error = validarPrecio(textoDe(medico))
    if (error) {
      setErrores({ ...errores, [medico.id]: error })
      setAviso('')
      return
    }
    const precio = Number(textoDe(medico))
    const resultado = await actualizarMedico(medico.id, { precio })
    if (!resultado.ok) {
      setErrores({ ...errores, [medico.id]: resultado.error })
      setAviso('')
      return
    }
    await recargar()
    setAviso(`Valor de ${medico.nombre} actualizado a ${formatearPesos(precio)}.`)
  }

  return (
    <div>
      <h1>Modificar costos</h1>
      <p>
        Define el valor de la consulta de cada médico. El cambio se ve de inmediato en el
        catálogo de la página de inicio.
      </p>

      {errorCarga && <Alert variant="danger">{errorCarga}</Alert>}
      {aviso && <Alert variant="success" role="status">{aviso}</Alert>}

      <ListGroup as="ul" variant="flush">
        {medicos.map((m) => (
          <ListGroup.Item as="li" key={m.id} className="py-3">
            <Row className="align-items-center g-2">
              <Col md={4}>
                <div className="fw-semibold">{m.nombre}</div>
                <div className="text-muted">{m.especialidad}</div>
              </Col>
              <Col xs={12} md={3}>
                Valor actual:{' '}
                <strong>{m.precio === undefined ? 'Sin definir' : formatearPesos(m.precio)}</strong>
              </Col>
              <Col xs={12} md={5}>
                <InputGroup hasValidation>
                  <Form.Control
                    type="number"
                    inputMode="numeric"
                    aria-label={`Nuevo valor para ${m.nombre}`}
                    placeholder="Nuevo valor. Ej: 25000"
                    value={textoDe(m)}
                    onChange={(e) => cambiar(m.id, e.target.value)}
                    isInvalid={!!errores[m.id]}
                  />
                  <Button
                    aria-label={`Guardar valor de ${m.nombre}`}
                    onClick={() => guardar(m)}
                  >
                    Guardar
                  </Button>
                  <Form.Control.Feedback type="invalid">{errores[m.id]}</Form.Control.Feedback>
                </InputGroup>
              </Col>
            </Row>
          </ListGroup.Item>
        ))}
      </ListGroup>
    </div>
  )
}

export default Costos
