import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Alert, Button, Col, Form, Row } from 'react-bootstrap'
import { useAuth } from '../context/auth'
import { crearCita, obtenerMedicos } from '../data/db'
import { useDatos } from '../hooks/useDatos'

// Para agendar hay que haber iniciado sesión (el backend identifica al paciente por su token).
function AgendarCita() {
  const { usuario } = useAuth()

  if (!usuario) {
    return (
      <section>
        <h1>Agendar cita</h1>
        <Alert variant="info">
          Para agendar una cita debes{' '}
          <Alert.Link as={Link} to="/login">iniciar sesión</Alert.Link> o{' '}
          <Alert.Link as={Link} to="/registro">crear una cuenta</Alert.Link>.
        </Alert>
      </section>
    )
  }

  return <FormularioCita />
}

function FormularioCita() {
  const { id } = useParams()
  const { datos: medicos, error: errorMedicos } = useDatos(obtenerMedicos, [])
  const medicoInicial = medicos.find((m) => m.id === id)

  // Si el usuario aún no eligió, se usa el médico que venía en la dirección (/agendar/:id).
  const [especialidadElegida, setEspecialidad] = useState(null)
  const [medicoElegidoId, setMedicoId] = useState(null)
  const especialidad = especialidadElegida ?? medicoInicial?.especialidad ?? ''
  const medicoId = medicoElegidoId ?? medicoInicial?.id ?? ''
  const [enviando, setEnviando] = useState(false)
  const [fecha, setFecha] = useState('')
  const [hora, setHora] = useState('')
  const [observaciones, setObservaciones] = useState('')
  const [errores, setErrores] = useState({})
  const [errorReserva, setErrorReserva] = useState('')
  const [citaCreada, setCitaCreada] = useState(null)

  const especialidades = [...new Set(medicos.map((m) => m.especialidad))]
  const medicosDeEspecialidad = medicos.filter((m) => m.especialidad === especialidad)
  const medicoElegido = medicos.find((m) => m.id === medicoId)
  const hoy = new Date().toLocaleDateString('en-CA') // AAAA-MM-DD en hora local

  const cambiarEspecialidad = (e) => {
    setEspecialidad(e.target.value)
    setMedicoId('')
  }

  const validar = () => {
    const nuevos = {}
    if (!especialidad) nuevos.especialidad = 'Selecciona una especialidad.'
    if (!medicoId) nuevos.medico = 'Selecciona un médico.'
    if (!fecha) nuevos.fecha = 'Selecciona la fecha de la cita.'
    else if (fecha < hoy) nuevos.fecha = 'La fecha no puede ser anterior a hoy.'
    if (!hora) nuevos.hora = 'Selecciona la hora de la cita.'
    else if (medicoElegido && (hora < medicoElegido.horaInicio || hora >= medicoElegido.horaFin)) {
      nuevos.hora = `${medicoElegido.nombre} atiende de ${medicoElegido.horaInicio} a ${medicoElegido.horaFin}.`
    }
    return nuevos
  }

  const manejarEnvio = async (e) => {
    e.preventDefault()
    setErrorReserva('')

    const nuevos = validar()
    setErrores(nuevos)
    if (Object.keys(nuevos).length > 0) return

    setEnviando(true)
    const resultado = await crearCita({
      medicoId: medicoElegido.id,
      fecha,
      hora,
      observaciones: observaciones.trim() || 'Sin observaciones particulares.',
    })
    setEnviando(false)

    if (!resultado.ok) {
      setErrorReserva(resultado.error)
      return
    }
    setCitaCreada(resultado.cita)
  }

  const agendarOtra = () => {
    setCitaCreada(null)
    setFecha('')
    setHora('')
    setObservaciones('')
    setErrores({})
  }

  if (citaCreada) {
    return (
      <section>
        <h1>Agendar cita</h1>
        <Alert variant="success">
          <Alert.Heading>¡Cita agendada!</Alert.Heading>
          <p className="mb-1">Código: <strong>{citaCreada.id}</strong></p>
          <p className="mb-1">Especialidad: {citaCreada.especialidad}</p>
          <p className="mb-1">Médico: {citaCreada.medico}</p>
          <p className="mb-1">Fecha: {citaCreada.fecha.split('-').reverse().join('/')}</p>
          <p className="mb-1">Hora: {citaCreada.hora} hrs</p>
          <p className="mb-0">Estado: {citaCreada.estado}</p>
        </Alert>
        <Button variant="outline-primary" onClick={agendarOtra}>
          Agendar otra cita
        </Button>
        <Link to="/mis-citas" className="btn btn-primary ms-2">
            Ver mis citas
        </Link>
      </section>
    )
  }

  return (
    <section>
      <h1>Agendar cita</h1>
      <p>Elige la especialidad, el médico y el horario que prefieras.</p>

      {errorMedicos && <Alert variant="danger">{errorMedicos}</Alert>}
      {errorReserva && <Alert variant="danger">{errorReserva}</Alert>}

      <Form noValidate onSubmit={manejarEnvio}>
        <Row>
          <Col md={6}>
            <Form.Group className="mb-3" controlId="especialidad">
              <Form.Label>Especialidad</Form.Label>
              <Form.Select
                value={especialidad}
                onChange={cambiarEspecialidad}
                isInvalid={!!errores.especialidad}
              >
                <option value="">-- Selecciona una especialidad --</option>
                {especialidades.map((esp) => (
                  <option key={esp} value={esp}>{esp}</option>
                ))}
              </Form.Select>
              <Form.Control.Feedback type="invalid">{errores.especialidad}</Form.Control.Feedback>
            </Form.Group>
          </Col>

          <Col md={6}>
            <Form.Group className="mb-3" controlId="medico">
              <Form.Label>Médico</Form.Label>
              <Form.Select
                value={medicoId}
                onChange={(e) => setMedicoId(e.target.value)}
                disabled={!especialidad}
                isInvalid={!!errores.medico}
              >
                <option value="">
                  {especialidad ? '-- Selecciona un médico --' : '-- Primero elige una especialidad --'}
                </option>
                {medicosDeEspecialidad.map((m) => (
                  <option key={m.id} value={m.id}>{m.nombre}</option>
                ))}
              </Form.Select>
              <Form.Control.Feedback type="invalid">{errores.medico}</Form.Control.Feedback>
            </Form.Group>
          </Col>
        </Row>

        <Row>
          <Col md={6}>
            <Form.Group className="mb-3" controlId="fecha">
              <Form.Label>Fecha</Form.Label>
              <Form.Control
                type="date"
                min={hoy}
                value={fecha}
                onChange={(e) => setFecha(e.target.value)}
                isInvalid={!!errores.fecha}
              />
              <Form.Control.Feedback type="invalid">{errores.fecha}</Form.Control.Feedback>
            </Form.Group>
          </Col>

          <Col md={6}>
            <Form.Group className="mb-3" controlId="hora">
              <Form.Label>Hora</Form.Label>
              <Form.Control
                type="time"
                value={hora}
                onChange={(e) => setHora(e.target.value)}
                isInvalid={!!errores.hora}
              />
              <Form.Control.Feedback type="invalid">{errores.hora}</Form.Control.Feedback>
              {medicoElegido && (
                <Form.Text muted>
                  Atiende de {medicoElegido.horaInicio} a {medicoElegido.horaFin}, citas de {medicoElegido.duracion} min.
                </Form.Text>
              )}
            </Form.Group>
          </Col>
        </Row>

        <Form.Group className="mb-4" controlId="observaciones">
          <Form.Label>Motivo de la consulta (opcional)</Form.Label>
          <Form.Control
            as="textarea"
            rows={3}
            placeholder="Escribe brevemente el motivo de tu consulta..."
            value={observaciones}
            onChange={(e) => setObservaciones(e.target.value)}
          />
        </Form.Group>

        <Button type="submit" variant="primary" size="lg" disabled={enviando}>
          Confirmar y agendar cita
        </Button>
      </Form>
    </section>
  )
}

export default AgendarCita
