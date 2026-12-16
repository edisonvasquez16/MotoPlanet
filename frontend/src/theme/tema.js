import { createTheme } from '@mui/material'
import { marca, neutros, funcionales } from './tokens'

// Identidad MotoPlanet (tomada del logo): azul = estructura, amarillo = acción/énfasis (texto siempre azul oscuro),
// verde = solo WhatsApp, ámbar = "Nuevo". El rojo queda reservado para errores.
const anilloFoco = { outline: `3px solid ${marca.marino}`, outlineOffset: 2, boxShadow: `0 0 0 5px ${neutros.blanco}` }

const base = createTheme({
  palette: {
    mode: 'light',
    primary: { main: marca.azul, dark: marca.azulOscuro, light: marca.azulClaro, contrastText: neutros.blanco },
    secondary: { main: marca.marino, light: marca.marinoClaro, contrastText: neutros.blanco },
    warning: { main: funcionales.advertencia, contrastText: marca.marino },
    success: { main: funcionales.exito, dark: funcionales.exitoOscuro, contrastText: neutros.blanco },
    error: { main: funcionales.error },
    info: { main: funcionales.info },
    background: { default: neutros.fondoSecundario, paper: neutros.fondo },
    text: { primary: neutros.texto, secondary: neutros.textoSecundario },
    divider: neutros.borde,
  },
})

const tema = createTheme(base, {
  palette: {
    accent: base.palette.augmentColor({ color: { main: marca.amarillo, dark: marca.amarilloOscuro, contrastText: marca.marino }, name: 'accent' }),
    surfaceVariant: { main: neutros.superficieImagen },
    whatsapp: base.palette.augmentColor({ color: { main: funcionales.whatsapp, dark: funcionales.exitoOscuro, contrastText: neutros.blanco }, name: 'whatsapp' }),
  },
  shape: { borderRadius: 8 },
  typography: {
    fontFamily: 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
    fontSize: 16,
    h1: { fontWeight: 800, fontSize: 'clamp(2rem, 5vw, 3.25rem)', lineHeight: 1.1, letterSpacing: '-0.02em' },
    h2: { fontWeight: 800, fontSize: 'clamp(1.5rem, 3vw, 2rem)', lineHeight: 1.2, letterSpacing: '-0.01em' },
    h3: { fontWeight: 700, fontSize: 'clamp(1.5rem, 3vw, 2rem)', lineHeight: 1.2 },
    h4: { fontWeight: 700, fontSize: '1.5rem', lineHeight: 1.25 },
    h5: { fontWeight: 700, fontSize: '1.25rem' },
    h6: { fontWeight: 700, fontSize: '1.125rem' },
    subtitle1: { fontSize: '1rem', fontWeight: 600, lineHeight: 1.4 },
    subtitle2: { fontSize: '0.875rem', fontWeight: 600 },
    body1: { fontSize: '1rem', lineHeight: 1.6 },
    body2: { fontSize: '0.875rem', lineHeight: 1.5 },
    caption: { fontSize: '0.875rem', lineHeight: 1.4 },
    overline: { fontSize: '0.875rem', fontWeight: 700, letterSpacing: '0.08em' },
    button: { textTransform: 'none', fontWeight: 700, fontSize: '1rem' },
  },
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        // clip evita el scroll horizontal sin crear contenedor de scroll (hidden rompe position: sticky del menú)
        ':root': { '--mp-marino': marca.marino, '--mp-blanco': neutros.blanco },
        'html, body': { overflowX: 'clip' },
        // Compensa el menú sticky al saltar a anclas (#eventos, #visitanos): móvil ≈ barra + buscador (~116px), escritorio ≈ 64px
        html: { scrollPaddingTop: 128, '@media (min-width: 900px)': { scrollPaddingTop: 80 } },
        'img': { maxWidth: '100%' },
        a: { color: 'inherit' },
        '@media (prefers-reduced-motion: reduce)': {
          '*, *::before, *::after': { animationDuration: '0.01ms !important', transitionDuration: '0.01ms !important', scrollBehavior: 'auto !important' },
        },
      },
    },
    MuiButtonBase: { styleOverrides: { root: { '&.Mui-focusVisible': anilloFoco } } },
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: {
        root: { borderRadius: 8, minHeight: 40, transition: 'background-color .15s, transform .1s, box-shadow .15s', '&:active': { transform: 'scale(0.98)' }, '&:focus-visible': anilloFoco },
        sizeLarge: { minHeight: 52, padding: '12px 28px' },
        sizeSmall: { minHeight: 36, fontSize: '0.875rem' },
      },
    },
    MuiIconButton: { styleOverrides: { root: { '&:focus-visible': anilloFoco } } },
    MuiChip: { styleOverrides: { root: { fontWeight: 600, fontSize: '0.875rem' }, sizeSmall: { fontSize: '0.875rem' } } },
    MuiCard: { defaultProps: { elevation: 0 }, styleOverrides: { root: { border: '1px solid', borderColor: 'divider' } } },
    MuiPaper: { styleOverrides: { rounded: { borderRadius: 12 } } },
    // Todo texto visible >= 14px: la etiqueta flotante no se reduce (scale 1) y el hueco del borde se ajusta
    MuiInputLabel: {
      styleOverrides: {
        root: { fontSize: '1rem' },
        shrink: { fontSize: '0.875rem', fontWeight: 600 },
        outlined: { '&.MuiInputLabel-shrink': { transform: 'translate(14px, -9px) scale(1)' } },
      },
    },
    MuiFormLabel: { styleOverrides: { root: { fontSize: '1rem' } } },
    MuiFormHelperText: { styleOverrides: { root: { fontSize: '0.875rem' } } },
    MuiSlider: { styleOverrides: { valueLabel: { fontSize: '0.875rem' } } },
    MuiTextField: { defaultProps: { variant: 'outlined' } },
    MuiOutlinedInput: { styleOverrides: { root: { backgroundColor: neutros.blanco, '& legend': { fontSize: '0.875em' } }, notchedOutline: { '& legend': { fontSize: '0.875em' } } } },
    MuiLink: { styleOverrides: { root: { '&:focus-visible': anilloFoco } } },
  },
})

export default tema
