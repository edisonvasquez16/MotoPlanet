import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

// Configuración de Vitest para pruebas de componentes React del panel admin.
// Se agregó porque el frontend no tenía ningún framework de testing de componentes
// (solo node --test para lógica pura en frontend/test/*.test.js, que se conserva).
export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./test-vitest/setup.js'],
    include: ['test-vitest/**/*.test.jsx'],
    css: false,
  },
})
