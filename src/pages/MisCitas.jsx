import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Alert, Badge, Button, Card, Col, Form, Modal, Row } from 'react-bootstrap'
import ConfirmarModal from '../components/ConfirmarModal'
import { useAuth } from '../context/auth'
import {
  METODOS_PAGO,
  cancelarCita,
  confirmarCita,
  devolverCita,
  obtenerBoleta,
  obtenerMisCitas,
  pagarCita,
} from '../data/db'
import { useDatos } from '../hooks/useDatos'
import { formatearPesos } from '../utils/formato'

// Color de la etiqueta según el estado de la cita.
const COLOR_ESTADO = {
  Solicitada: 'warning',
  Confirmada: 'success',
  Atendida: 'secondary',
  Cancelada: 'danger',
  Inasistida: 'dark',
}

const formatearFecha = (fecha) => fecha.split('-').reverse().join('/')

// "2026-12-06T21:10:00" -> "06/12/2026 21:10"
const formatearFechaHora = (iso) =>
  `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)} ${iso.slice(11, 16)}`

// Ordena de la cita más próxima a la más lejana.
const porFechaYHora = (a, b) =>
  `${a.fecha} ${a.hora}`.localeCompare(`${b.fecha} ${b.hora}`)

// Las citas son del paciente que inició sesión; sin sesión se le pide ingresar.
function MisCitas() {
  const { usuario } = useAuth()

  if (!usuario) {
    return (
      <section>
        <h1>Mis citas</h1>
        <Alert variant="info">
          Para ver tus citas debes{' '}
          <Alert.Link as={Link} to="/login">iniciar sesión</Alert.Link>.
        </Alert>
      </section>
    )
  }

  return <ListaCitas />
}

function ListaCitas() {
  const { datos: citas, cargando, error, recargar } = useDatos(obtenerMisCitas, [])
  const [errorAccion, setErrorAccion] = useState('')
  // dialogo: null o { tipo: 'pagar' | 'devolver' | 'boleta', cita, boleta? }
  const [dialogo, setDialogo] = useState(null)
  const [metodo, setMetodo] = useState('TARJETA')

  // accion = confirmarCita o cancelarCita; después se vuelven a pedir las citas al servidor.
  const cambiarEstado = async (accion, id) => {
    setErrorAccion('')
    const resultado = await accion(id)
    if (!resultado.ok) setErrorAccion(resultado.error)
    await recargar()
  }

  const abrirPago = (cita) => {
    setErrorAccion('')
    setMetodo('TARJETA')
    setDialogo({ tipo: 'pagar', cita })
  }

  const confirmarPago = async () => {
    const { cita } = dialogo
    const resultado = await pagarCita(cita.id, metodo)
    await recargar()
    if (!resultado.ok) {
      setDialogo(null)
      setErrorAccion(resultado.error)
      return
    }
    setDialogo({ tipo: 'boleta', cita, boleta: resultado.boleta })
  }

  const verBoleta = async (cita) => {
    setErrorAccion('')
    const resultado = await obtenerBoleta(cita.id)
    if (!resultado.ok) {
      setErrorAccion(resultado.error)
      return
    }
    setDialogo({ tipo: 'boleta', cita, boleta: resultado.boleta })
  }

  const confirmarDevolucion = async () => {
    const { cita } = dialogo
    const resultado = await devolverCita(cita.id)
    await recargar()
    if (!resultado.ok) {
      setDialogo(null)
      setErrorAccion(resultado.error)
      return
    }
    setDialogo({ tipo: 'boleta', cita, boleta: resultado.boleta })
  }

  const porConfirmar = citas.filter((c) => c.estado === 'Solicitada').sort(porFechaYHora)
  const historial = citas.filter((c) => c.estado !== 'Solicitada').sort(porFechaYHora)

  const tarjeta = (cita) => (
    <Col xs={12} md={6} lg={4} key={cita.id} className="mb-4">
      <Card as="article" aria-label={`Cita ${cita.id}`} className="h-100 shadow-sm">
        <Card.Body className="d-flex flex-column">
          <div className="d-flex justify-content-between align-items-start mb-2">
            <Card.Title className="mb-0">{cita.especialidad}</Card.Title>
            <div className="d-flex flex-column align-items-end gap-1">
              <Badge bg={COLOR_ESTADO[cita.estado] ?? 'secondary'}>{cita.estado}</Badge>
              {cita.pago === 'PAGADO' && <Badge bg="primary">Pagada</Badge>}
              {cita.pago === 'DEVUELTO' && <Badge bg="secondary">Pago devuelto</Badge>}
            </div>
          </div>
          <Card.Subtitle className="mb-3 text-muted">{cita.medico}</Card.Subtitle>
          <Card.Text>
            Código: {cita.id}
            <br />
            Fecha: {formatearFecha(cita.fecha)}
            <br />
            Hora: {cita.hora} hrs
            <br />
            Valor: {formatearPesos(cita.valor ?? 0)}
            <br />
            Motivo: {cita.observaciones}
          </Card.Text>

          <div className="mt-auto d-flex flex-wrap gap-2">
            {(cita.estado === 'Solicitada' || cita.estado === 'Confirmada') && (
              <>
                {cita.estado === 'Solicitada' && (
                  <Button variant="success" onClick={() => cambiarEstado(confirmarCita, cita.id)}>
                    Confirmar
                  </Button>
                )}
                {cita.pago === 'PAGADO' ? (
                  <Button variant="outline-danger" onClick={() => setDialogo({ tipo: 'devolver', cita })}>
                    Devolver pago
                  </Button>
                ) : (
                  <>
                    <Button variant="primary" onClick={() => abrirPago(cita)}>Pagar</Button>
                    <Button variant="outline-danger" onClick={() => cambiarEstado(cancelarCita, cita.id)}>
                      Cancelar
                    </Button>
                  </>
                )}
              </>
            )}
            {cita.pago && (
              <Button variant="outline-secondary" onClick={() => verBoleta(cita)}>Ver boleta</Button>
            )}
          </div>
        </Card.Body>
      </Card>
    </Col>
  )

  return (
    <section>
      <h1>Mis citas</h1>
      <p>Revisa tus citas, confírmalas, págalas o cancélalas.</p>

      {error && <Alert variant="danger">{error}</Alert>}
      {errorAccion && <Alert variant="danger">{errorAccion}</Alert>}
      {cargando && <p className="text-muted">Cargando tus citas...</p>}

      {!cargando && !error && citas.length === 0 && (
        <Alert variant="info">
          Todavía no tienes citas.{' '}
          <Alert.Link as={Link} to="/agendar">Agenda tu primera cita</Alert.Link>
        </Alert>
      )}

      {porConfirmar.length > 0 && (
        <>
          <h2 className="h4">Por confirmar</h2>
          <p className="text-muted">
            Estas citas están solicitadas. Confírmalas para reservar tu horario, págalas o cancélalas.
          </p>
          <Row>{porConfirmar.map(tarjeta)}</Row>
        </>
      )}

      {historial.length > 0 && (
        <>
          <h2 className="h4">Historial</h2>
          <Row>{historial.map(tarjeta)}</Row>
        </>
      )}

      <Modal show={dialogo?.tipo === 'pagar'} onHide={() => setDialogo(null)} centered>
        <Modal.Header closeButton>
          <Modal.Title>Pagar cita {dialogo?.cita.id}</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <p>
            {dialogo?.cita.medico} · {dialogo?.cita.especialidad}
            <br />
            Total a pagar: <strong>{formatearPesos(dialogo?.cita.valor ?? 0)}</strong>
          </p>
          <Form.Group controlId="metodo-pago">
            <Form.Label>Método de pago</Form.Label>
            <Form.Select value={metodo} onChange={(e) => setMetodo(e.target.value)}>
              {METODOS_PAGO.map((m) => (
                <option key={m.valor} value={m.valor}>{m.etiqueta}</option>
              ))}
            </Form.Select>
          </Form.Group>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setDialogo(null)}>Cancelar</Button>
          <Button onClick={confirmarPago}>Confirmar pago</Button>
        </Modal.Footer>
      </Modal>

      <ConfirmarModal
        mostrar={dialogo?.tipo === 'devolver'}
        titulo="Devolver pago"
        mensaje="Se anulará la cita y se devolverá tu pago: el 100% si faltan 24 horas o más para la cita, o el 50% si falta menos. ¿Deseas continuar?"
        textoConfirmar="Devolver pago"
        onConfirmar={confirmarDevolucion}
        onCancelar={() => setDialogo(null)}
      />

      <Modal show={dialogo?.tipo === 'boleta'} onHide={() => setDialogo(null)} centered>
        <Modal.Header closeButton>
          <Modal.Title>Boleta {dialogo?.boleta?.numero}</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {dialogo?.boleta && (
            <>
              <p className="mb-2">
                Cita: {dialogo.cita.id} · {dialogo.cita.medico}
                <br />
                Fecha de pago: {formatearFechaHora(dialogo.boleta.fechaPago)}
                <br />
                Método: {METODOS_PAGO.find((m) => m.valor === dialogo.boleta.metodo)?.etiqueta}
                <br />
                Monto pagado: <strong>{formatearPesos(dialogo.boleta.monto)}</strong>
              </p>
              {dialogo.boleta.estado === 'DEVUELTO' && (
                <Alert variant="info" className="mb-0">
                  Pago devuelto el {formatearFechaHora(dialogo.boleta.fechaDevolucion)}. Monto devuelto:{' '}
                  <strong>{formatearPesos(dialogo.boleta.montoDevuelto)}</strong>
                </Alert>
              )}
            </>
          )}
        </Modal.Body>
        <Modal.Footer>
          <Button onClick={() => setDialogo(null)}>Cerrar</Button>
        </Modal.Footer>
      </Modal>
    </section>
  )
}

export default MisCitas