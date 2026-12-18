import { useState } from 'react'
import { Navigate } from 'react-router-dom'
import { Box, Paper, TextField, Button, Typography, Alert } from '@mui/material'
import PeopleIcon from '@mui/icons-material/People'
import ArrowBackIcon from '@mui/icons-material/ArrowBack'
import StorefrontIcon from '@mui/icons-material/Storefront'
import { useSesion } from './useSesion'
import logo from '../../assets/MotoPlanetLogo.jpeg'

export default function PaginaLogin() {
  const { usuario, cargando, iniciar } = useSesion()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [enviando, setEnviando] = useState(false)

  if (!cargando && usuario) return <Navigate to="/admin" replace />

  const enviar = async (e) => {
    e.preventDefault()
    setError('')
    setEnviando(true)
    try {
      await iniciar(email, password)
    } catch (err) {
      setError(err.message)
    } finally {
      setEnviando(false)
    }
  }

  return (
    <Box sx={{ minHeight: '100vh', display: 'grid', placeItems: 'center', p: 2, bgcolor: 'secondary.main', backgroundImage: (t) => `linear-gradient(135deg, ${t.palette.secondary.main} 55%, ${t.palette.primary.main} 100%)` }}>
      <Paper component="form" onSubmit={enviar} sx={{ p: 4, width: '100%', maxWidth: 400, borderTop: 6, borderColor: 'accent.main', animation: 'mp-entrada .25s ease-out' }}>
        <Box component="img" src={logo} alt="MotoPlanet Popayán" sx={{ display: 'block', mx: 'auto', mb: 2, maxWidth: 220, width: '100%', height: 96, objectFit: 'contain' }} />
        <Typography variant="h5" component="h1" gutterBottom>Panel administrativo</Typography>
        {error && <Alert severity="error" role="alert" sx={{ mb: 2 }}>{error}</Alert>}
        <TextField label="Usuario" type="text" value={email} onChange={(e) => setEmail(e.target.value)} fullWidth required margin="normal" autoComplete="username" />
        <TextField label="Contraseña" type="password" value={password} onChange={(e) => setPassword(e.target.value)} fullWidth required margin="normal" autoComplete="current-password" />
        <Button type="submit" variant="contained" fullWidth size="large" disabled={enviando} sx={{ mt: 2 }} startIcon={<PeopleIcon />}>Ingresar</Button>
        <Button href="/" variant="text" fullWidth startIcon={<StorefrontIcon
        
        />} >Tienda</Button>
      </Paper>
    </Box>
  )
}
