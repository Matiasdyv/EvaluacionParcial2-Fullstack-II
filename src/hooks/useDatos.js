import { useCallback, useEffect, useState } from 'react'

// Carga datos desde la API al abrir la pantalla.
// "cargar" debe ser una función estable (definida fuera del componente) que devuelva una promesa.
export function useDatos(cargar, inicial) {
  const [datos, setDatos] = useState(inicial)
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')

  const recargar = useCallback(async () => {
    try {
      setDatos(await cargar())
      setError('')
    } catch (e) {
      setError(e.message)
    } finally {
      setCargando(false)
    }
  }, [cargar])

  useEffect(() => {
    recargar()
  }, [recargar])

  return { datos, cargando, error, recargar }
}
