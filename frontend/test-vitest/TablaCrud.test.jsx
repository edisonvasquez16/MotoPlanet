// Pruebas de componentes del panel admin (TablaCrud + PaginasAdmin) con mocks de servicioAdmin.js.
// Cubren: render del formulario, validación de campos requeridos, estado de carga durante el envío,
// manejo de error simulado del backend y actualización del listado tras un guardado exitoso.
import { describe, test, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AdminCategorias } from '../src/modules/admin/PaginasAdmin'

vi.mock('../src/modules/admin/servicioAdmin', () => ({
  listarRecurso: vi.fn(),
  crearRecurso: vi.fn(),
  actualizarRecurso: vi.fn(),
  eliminarRecurso: vi.fn(),
}))

import { listarRecurso, crearRecurso } from '../src/modules/admin/servicioAdmin'

const categoriaExistente = { id: 1, nombre: 'Cascos', slug: 'cascos', orden: 1, admite_subcategorias: 0, activa: 1 }

beforeEach(() => {
  vi.clearAllMocks()
  listarRecurso.mockResolvedValue({ datos: [categoriaExistente] })
})

describe('AdminCategorias (TablaCrud)', () => {
  test('renderiza el listado inicial con la categoría existente', async () => {
    render(<AdminCategorias />)
    expect(await screen.findByText('Cascos')).toBeInTheDocument()
  })

  test('el formulario exige el campo nombre como requerido', async () => {
    const usuario = userEvent.setup()
    render(<AdminCategorias />)
    await screen.findByText('Cascos')

    await usuario.click(screen.getByRole('button', { name: 'Nuevo' }))
    const campoNombre = await screen.findByRole('textbox', { name: 'Nombre' })
    expect(campoNombre).toBeRequired()

    // El navegador bloquea el submit por el atributo required; crearRecurso no debe llamarse
    await usuario.click(screen.getByRole('button', { name: 'Guardar' }))
    expect(crearRecurso).not.toHaveBeenCalled()
  })

  test('muestra "Guardando…" mientras la petición de creación está en curso', async () => {
    let resolverCreacion
    crearRecurso.mockImplementation(() => new Promise((r) => { resolverCreacion = r }))
    const usuario = userEvent.setup()
    render(<AdminCategorias />)
    await screen.findByText('Cascos')

    await usuario.click(screen.getByRole('button', { name: 'Nuevo' }))
    await usuario.type(await screen.findByRole('textbox', { name: 'Nombre' }), 'Guantes')
    await usuario.click(screen.getByRole('button', { name: 'Guardar' }))

    expect(await screen.findByRole('button', { name: 'Guardando…' })).toBeDisabled()
    resolverCreacion({ datos: { id: 2, nombre: 'Guantes', slug: 'guantes', orden: 0, admite_subcategorias: 0, activa: 1 } })
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Guardando…' })).not.toBeInTheDocument())
  })

  test('muestra el mensaje de error del backend cuando la creación falla', async () => {
    crearRecurso.mockRejectedValue(new Error('El slug ya existe'))
    const usuario = userEvent.setup()
    render(<AdminCategorias />)
    await screen.findByText('Cascos')

    await usuario.click(screen.getByRole('button', { name: 'Nuevo' }))
    await usuario.type(await screen.findByRole('textbox', { name: 'Nombre' }), 'Cascos')
    await usuario.click(screen.getByRole('button', { name: 'Guardar' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('El slug ya existe')
    // El diálogo permanece abierto para que el usuario corrija el error
    expect(screen.getByRole('button', { name: 'Guardar' })).toBeInTheDocument()
  })

  test('tras un guardado exitoso, recarga y muestra el nuevo registro en el listado', async () => {
    crearRecurso.mockResolvedValue({ datos: { id: 2, nombre: 'Guantes', slug: 'guantes', orden: 0, admite_subcategorias: 0, activa: 1 } })
    listarRecurso.mockResolvedValueOnce({ datos: [categoriaExistente] })
      .mockResolvedValueOnce({ datos: [categoriaExistente, { id: 2, nombre: 'Guantes', slug: 'guantes', orden: 0, admite_subcategorias: 0, activa: 1 }] })

    const usuario = userEvent.setup()
    render(<AdminCategorias />)
    await screen.findByText('Cascos')

    await usuario.click(screen.getByRole('button', { name: 'Nuevo' }))
    await usuario.type(await screen.findByRole('textbox', { name: 'Nombre' }), 'Guantes')
    await usuario.click(screen.getByRole('button', { name: 'Guardar' }))

    await waitFor(() => expect(listarRecurso).toHaveBeenCalledTimes(2))
    expect(await screen.findByText('Guantes')).toBeInTheDocument()
    // El diálogo se cierra tras guardar (deja de estar en el documento)
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })
})
