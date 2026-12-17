import { createTheme } from '@mui/material'
import temaBase from './tema'

// Tema del panel /admin: hereda TODA la identidad visual (paleta, tipografía base, tokens)
// de temaBase vía createTheme(temaBase, overrides), y solo ajusta densidad (tamaños,
// paddings, alturas) para mostrar más información por pantalla en tablas/formularios.
// PROHIBIDO usar este archivo fuera de /admin: la tienda pública sigue usando temaBase.
//
// Decisión de spacing: se reduce la unidad de 8 a 6px. Así, cualquier sx={{ p: 2, gap: 1 }}
// ya escrito en los componentes del admin se compacta automáticamente (16px -> 12px, 8px -> 6px)
// sin tener que tocar cada componente uno por uno. Se mantiene múltiplo entero para que el
// grid de 8px de Material Design siga siendo predecible, solo que a menor escala.
//
// IMPORTANTE: createTheme(temaExistente, overrides) NO reprocesa `spacing` cuando se pasa en
// el segundo argumento (overrides); solo lo hace cuando `spacing` viene en el PRIMER argumento
// (opciones "crudas"), ya que ahí es donde createTheme invoca internamente createSpacing().
// Si se pusiera spacing: 6 en el segundo argumento, theme.spacing quedaría como el número 6
// en vez de una función, y componentes internos de MUI (Table, Dialog, etc.) que llaman
// theme.spacing(x) como función truenan con "theme.spacing is not a function".
// Solución: generar primero un tema intermedio con createTheme({ ...temaBase, spacing: 6 })
// (aquí spacing SÍ se reprocesa correctamente) y luego fusionar los overrides de
// typography/components sobre ese resultado con un segundo createTheme.
const temaAdmin = createTheme(
  createTheme({ ...temaBase, spacing: 6 }),
  {
  typography: {
    fontSize: 14,
    h4: { fontSize: '1.25rem' },
    h5: { fontSize: '1.0625rem' },
    h6: { fontSize: '0.9375rem' },
    subtitle1: { fontSize: '0.875rem' },
    subtitle2: { fontSize: '0.8125rem' },
    body1: { fontSize: '0.875rem' },
    body2: { fontSize: '0.8125rem' },
    caption: { fontSize: '0.75rem' },
    button: { fontSize: '0.8125rem' },
  },
  components: {
    MuiButton: {
      styleOverrides: {
        root: { minHeight: 34, padding: '6px 14px' },
        sizeSmall: { minHeight: 28, fontSize: '0.75rem', padding: '4px 10px' },
        sizeLarge: { minHeight: 42, padding: '8px 20px' },
      },
    },
    MuiIconButton: {
      styleOverrides: {
        root: { padding: 6 },
        sizeSmall: { padding: 4 },
      },
    },
    MuiTextField: { defaultProps: { size: 'small' } },
    MuiFormControl: { defaultProps: { size: 'small' } },
    MuiInputBase: { styleOverrides: { root: { fontSize: '0.875rem' } } },
    MuiOutlinedInput: {
      styleOverrides: {
        root: { fontSize: '0.875rem' },
        input: { padding: '8px 10px' },
      },
    },
    MuiInputLabel: {
      styleOverrides: {
        root: { fontSize: '0.875rem' },
        shrink: { fontSize: '0.8125rem', fontWeight: 600 },
      },
    },
    MuiFormHelperText: { styleOverrides: { root: { fontSize: '0.75rem' } } },
    MuiChip: {
      styleOverrides: {
        root: { fontSize: '0.75rem', height: 24 },
        sizeSmall: { fontSize: '0.6875rem', height: 20 },
      },
    },
    // Paper/Card: MUI no permite forzar el padding interno globalmente porque el padding
    // lo define cada componente que usa Paper/Card vía sx. Convención admin: usar p: 1 o
    // p: 1.5 (equivalentes a ~6-9px con la nueva unidad de spacing) en vez de p: 2.
    MuiCard: { styleOverrides: { root: { borderRadius: 8 } } },
    MuiTableCell: {
      styleOverrides: {
        root: { padding: '6px 8px', fontSize: '0.8125rem', lineHeight: 1.3 },
        head: { fontWeight: 700, fontSize: '0.75rem', padding: '8px 8px' },
        sizeSmall: { padding: '4px 8px' },
      },
    },
    MuiTableRow: { styleOverrides: { root: { height: 'auto' } } },
    MuiTableHead: { styleOverrides: { root: { '& .MuiTableCell-root': { padding: '8px 8px' } } } },
    MuiDialogTitle: { styleOverrides: { root: { padding: '12px 16px', fontSize: '1.0625rem' } } },
    MuiDialogContent: { styleOverrides: { root: { padding: '12px 16px' } } },
    MuiDialogActions: { styleOverrides: { root: { padding: '8px 16px' } } },
    MuiListItemButton: { styleOverrides: { root: { minHeight: 36, paddingTop: 4, paddingBottom: 4 } } },
  },
  },
)

export default temaAdmin
