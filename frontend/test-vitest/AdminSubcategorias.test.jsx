// Pruebas de AdminSubcategorias: formulario con select dependiente de categorías y validación
// de nombre duplicado dentro de la misma categoría (lógica `validar` propia de este módulo).
import { describe, test, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AdminSubcategorias } from '../src/modules/admin/PaginasAdmin'

vi.mock('../src/modules/admin/servicioAdmin', () => ({
  listarRecurso: vi.fn(),
  crearRecurso: vi.fn(),
  actualizarRecurso: vi.fn(),
  eliminarRecurso: vi.fn(),
}))

import { listarRecurso, crearRecurso } from '../src/modules/admin/servicioAdmin'

const categorias = [{ id: 1, nombre: 'Accesorios', admite_subcategorias: 1 }]
const subcategoriaExistente = { id: 10, categoria_id: 1, categoria_nombre: 'Accesorios', nombre: 'Candados', slug: 'candados', orden: 0, activa: 1 }

beforeEach(() => {
  vi.clearAllMocks()
  listarRecurso.mockImplementation((recurso) => {
    if (recurso === 'categorias') return Promise.resolve({ datos: categorias })
    return Promise.resolve({ datos: [subcategoriaExistente] })
  })
})

describe('AdminSubcategorias (TablaCrud)', () => {
  test('renderiza el listado con la subcategoría existente y su categoría', async () => {
    render(<AdminSubcategorias />)
    expect(await screen.findByText('Candados')).toBeInTheDocument()
  })

  test('rechaza un nombre duplicado en la misma categoría antes de llamar al backend', async () => {
    const usuario = userEvent.setup()
    render(<AdminSubcategorias />)
    await screen.findByText('Candados')

    await usuario.click(screen.getByRole('button', { name: 'Nuevo' }))
    await usuario.type(await screen.findByRole('textbox', { name: 'Nombre' }), 'Candados')
    const selectCategoria = await screen.findByRole('combobox', { name: 'Categoría principal' })
    await usuario.click(selectCategoria)
    await usuario.click(await screen.findByRole('option', { name: 'Accesorios' }))
    await usuario.click(screen.getByRole('button', { name: 'Guardar' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Ya existe una subcategoría con ese nombre en la categoría principal.')
    expect(crearRecurso).not.toHaveBeenCalled()
  })

  test('con un nombre nuevo, guarda y recarga el listado', async () => {
    crearRecurso.mockResolvedValue({ datos: { id: 11, categoria_id: 1, categoria_nombre: 'Accesorios', nombre: 'Maletas', slug: 'maletas', orden: 0, activa: 1 } })
    listarRecurso.mockImplementation((recurso) => {
      if (recurso === 'categorias') return Promise.resolve({ datos: categorias })
      return Promise.resolve({ datos: [subcategoriaExistente] })
    })

    const usuario = userEvent.setup()
    render(<AdminSubcategorias />)
    await screen.findByText('Candados')

    await usuario.click(screen.getByRole('button', { name: 'Nuevo' }))
    await usuario.type(await screen.findByRole('textbox', { name: 'Nombre' }), 'Maletas')
    const selectCategoria = await screen.findByRole('combobox', { name: 'Categoría principal' })
    await usuario.click(selectCategoria)
    await usuario.click(await screen.findByRole('option', { name: 'Accesorios' }))

    listarRecurso.mockImplementationOnce((recurso) => {
      if (recurso === 'categorias') return Promise.resolve({ datos: categorias })
      return Promise.resolve({ datos: [subcategoriaExistente, { id: 11, categoria_id: 1, categoria_nombre: 'Accesorios', nombre: 'Maletas', slug: 'maletas', orden: 0, activa: 1 }] })
    })
    await usuario.click(screen.getByRole('button', { name: 'Guardar' }))

    await waitFor(() => expect(crearRecurso).toHaveBeenCalledWith('subcategorias', expect.objectContaining({ nombre: 'Maletas', categoria_id: 1 })))
    expect(await screen.findByText('Maletas')).toBeInTheDocument()
  })
})
