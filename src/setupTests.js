import '@testing-library/jest-dom/vitest'
import { beforeEach } from 'vitest'
import { instalarApiFalsa } from './test/apiFalsa'

// Antes de cada test: sesión vacía y una API falsa con los datos iniciales (no se usa el backend real).
beforeEach(() => {
  localStorage.clear()
  instalarApiFalsa()
})