import { useState } from 'react'
import { Alert, Badge, Button, Modal, Table } from 'react-bootstrap'
import CampoFormulario from '../../components/CampoFormulario'
import ConfirmarModal from '../../components/ConfirmarModal'
import { useAuth } from '../../context/auth'
import {
  crearUsuarioSistema,
  darDeBajaUsuario,
  editarUsuarioSistema,
  obtenerUsuariosSistema,
} from '../../data/db'
import { useDatos } from '../../hooks/useDatos'
import { ROLES, validarUsuarioAdmin } from '../../utils/validacionesAdmin'

const FORMULARIO_VACIO = {
  rut: '',
  nombre: '',
  apellidoPaterno: '',
  apellidoMaterno: '',
  email: '',
  telefono: '',
  fechaNacimiento: '',
  rol: 'PACIENTE',
  password: '',
}

function Usuarios() {
  const { admin } = useAuth()
  const { datos: usuarios, error: errorCarga, recargar } = useDatos(obtenerUsuariosSistema, [])

  const [formulario, setFormulario] = useState(null) // null = cerrado; { id: null } al crear
  const [valores, setValores] = useState(FORMULARIO_VACIO)
  const [errores, setErrores] = useState({})
  const [errorServidor, setErrorServidor] = useState('')
  const [aDarDeBaja, setADarDeBaja] = useState(null)
  const [aviso, setAviso] = useState('')
  const [errorAccion, setErrorAccion] = useState('')

  const abrir = (usuario) => {
    setAviso('')
    setErrorAccion('')
    setErrores({})
    setErrorServidor('')
    setValores(usuario ? { ...usuario, password: '' } : FORMULARIO_VACIO)
    setFormulario({ id: usuario ? usuario.id : null })
  }

  const cambiar = (campo) => (e) => {
    setValores({ ...valores, [campo]: e.target.value })
    setErrores({ ...errores, [campo]: '' })
    setErrorServidor('')
  }

  const guardar = async (e) => {
    e.preventDefault()
    const esNuevo = formulario.id === null
    const nuevosErrores = validarUsuarioAdmin(valores, esNuevo)
    if (Object.keys(nuevosErrores).length > 0) {
      setErrores(nuevosErrores)
      return
    }
    const resultado = esNuevo
      ? await crearUsuarioSistema(valores)
      : await editarUsuarioSistema(formulario.id, valores)
    if (!resultado.ok) {
      setErrorServidor(resultado.error)
      return
    }
    setFormulario(null)
    await recargar()
    setAviso(esNuevo ? `Usuario "${resultado.usuario.nombre}" creado.` : `Usuario "${resultado.usuario.nombre}" actualizado.`)
  }

  const confirmarBaja = async () => {
    const usuario = aDarDeBaja
    setADarDeBaja(null)
    setAviso('')
    setErrorAccion('')
    const resultado = await darDeBajaUsuario(usuario.id)
    if (!resultado.ok) {
      setErrorAccion(resultado.error)
      return
    }
    await recargar()
    setAviso(`Usuario "${usuario.nombre}" dado de baja.`)
  }

  return (
    <div>
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
        <h1 className="mb-0">Usuarios</h1>
        <Button onClick={() => abrir(null)}>Nuevo usuario</Button>
      </div>
      <p>Crea administradores y pacientes, modifica sus datos o dalos de baja.</p>

      {errorCarga && <Alert variant="danger">{errorCarga}</Alert>}
      {errorAccion && <Alert variant="danger">{errorAccion}</Alert>}
      {aviso && <Alert variant="success" role="status">{aviso}</Alert>}

      <Table responsive hover>
        <thead>
          <tr>
            <th>RUT</th>
            <th>Nombre</th>
            <th>Correo</th>
            <th>Rol</th>
            <th>Estado</th>
            <th className="text-end">Acciones</th>
          </tr>
        </thead>
        <tbody>
          {usuarios.map((u) => (
            <tr key={u.id}>
              <td>{u.rut}</td>
              <td>{`${u.nombre} ${u.apellidoPaterno} ${u.apellidoMaterno}`.trim()}</td>
              <td>{u.email}</td>
              <td>
                <Badge bg={u.rol === 'ADMIN' ? 'dark' : 'info'}>{u.rol === 'ADMIN' ? 'Administrador' : 'Paciente'}</Badge>
              </td>
              <td>
                <Badge bg={u.activo ? 'success' : 'secondary'}>{u.activo ? 'Activo' : 'Inactivo'}</Badge>
              </td>
              <td className="text-end">
                <Button
                  size="sm"
                  variant="outline-primary"
                  className="me-2"
                  aria-label={`Editar ${u.nombre}`}
                  onClick={() => abrir(u)}
                >
                  Editar
                </Button>
                <Button
                  size="sm"
                  variant="outline-danger"
                  aria-label={`Dar de baja a ${u.nombre}`}
                  disabled={!u.activo || u.email === admin.email}
                  onClick={() => setADarDeBaja(u)}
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
          <Modal.Title>{formulario?.id === null ? 'Nuevo usuario' : 'Editar usuario'}</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {errorServidor && <Alert variant="danger">{errorServidor}</Alert>}
          <form id="form-usuario" onSubmit={guardar} noValidate>
            <CampoFormulario id="rut" etiqueta="RUT" placeholder="12345678-5" value={valores.rut} onChange={cambiar('rut')} error={errores.rut} />
            <CampoFormulario id="nombre" etiqueta="Nombre" value={valores.nombre} onChange={cambiar('nombre')} error={errores.nombre} />
            <CampoFormulario id="apellidoPaterno" etiqueta="Apellido paterno (opcional)" value={valores.apellidoPaterno} onChange={cambiar('apellidoPaterno')} />
            <CampoFormulario id="apellidoMaterno" etiqueta="Apellido materno (opcional)" value={valores.apellidoMaterno} onChange={cambiar('apellidoMaterno')} />
            <CampoFormulario id="email" etiqueta="Correo" type="email" value={valores.email} onChange={cambiar('email')} error={errores.email} />
            <CampoFormulario id="telefono" etiqueta="Teléfono (opcional)" placeholder="912345678" value={valores.telefono} onChange={cambiar('telefono')} error={errores.telefono} />
            <CampoFormulario id="fechaNacimiento" etiqueta="Fecha de nacimiento (opcional)" type="date" value={valores.fechaNacimiento} onChange={cambiar('fechaNacimiento')} error={errores.fechaNacimiento} />
            <CampoFormulario id="rol" etiqueta="Rol" tipo="select" value={valores.rol} onChange={cambiar('rol')} error={errores.rol}>
              {ROLES.map((r) => (
                <option key={r} value={r}>{r === 'ADMIN' ? 'Administrador' : 'Paciente'}</option>
              ))}
            </CampoFormulario>
            <CampoFormulario
              id="password"
              etiqueta={formulario?.id === null ? 'Contraseña' : 'Contraseña (déjala vacía para no cambiarla)'}
              type="password"
              value={valores.password}
              onChange={cambiar('password')}
              error={errores.password}
            />
          </form>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setFormulario(null)}>Cancelar</Button>
          <Button type="submit" form="form-usuario">Guardar</Button>
        </Modal.Footer>
      </Modal>

      <ConfirmarModal
        mostrar={aDarDeBaja !== null}
        titulo="Dar de baja a un usuario"
        mensaje={`¿Seguro que quieres dar de baja a ${aDarDeBaja?.nombre}? Ya no podrá iniciar sesión.`}
        textoConfirmar="Dar de baja"
        onConfirmar={confirmarBaja}
        onCancelar={() => setADarDeBaja(null)}
      />
    </div>
  )
}

export default Usuarios