import { RouterProvider } from 'react-router-dom'
import { ThemeProvider, CssBaseline } from '@mui/material'
import tema from './theme/tema'
import router from './app/router'

export default function App() {
  return (
    <ThemeProvider theme={tema}>
      <CssBaseline />
      <RouterProvider router={router} />
    </ThemeProvider>
  )
}
