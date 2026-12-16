// Única fuente de verdad de la identidad visual. Colores medidos del logo oficial (MotoPlanetLogo.jpeg):
// azul marino/profundo, amarillo y azul claro sobre blanco. Ningún componente debe declarar HEX/rgba propios.
export const marca = {
  azul: '#0B3A7A',
  azulOscuro: '#082C5E',
  azulClaro: '#75B8F2',
  marino: '#0B1F3F',
  marinoClaro: '#16305C',
  amarillo: '#F3D431',
  amarilloOscuro: '#D9B814',
}

export const neutros = {
  fondo: '#FFFFFF',
  fondoSecundario: '#F4F7FB',
  superficieImagen: '#EAF0F8',
  borde: '#D6DEEA',
  texto: '#0B1F3F',
  textoSecundario: '#4A5A72',
  blanco: '#FFFFFF',
}

// Colores funcionales: conservan su significado semántico
export const funcionales = {
  exito: '#0F7A40',
  exitoOscuro: '#0B5E31',
  advertencia: '#F5A524',
  error: '#C62828',
  info: '#1565C0',
  whatsapp: '#0F7A40',
}

// Transparencias derivadas de la marca (overlays, sombras, superficies sobre fondo oscuro)
export const alfa = {
  marino55: 'rgba(11,31,63,.55)',
  marino80: 'rgba(11,31,63,.8)',
  marino95: 'rgba(11,31,63,.95)',
  marino92: 'rgba(11,31,63,.92)',
  marino72: 'rgba(11,31,63,.72)',
  marino96: 'rgba(11,31,63,.96)',
  marino30: 'rgba(11,31,63,.3)',
  marino50: 'rgba(11,31,63,.5)',
  marino15: 'rgba(11,31,63,.15)',
  sombra12: 'rgba(11,31,63,.12)',
  sombraHeader: 'rgba(11,31,63,.28)',
  focoBusqueda: 'rgba(11,58,122,.22)',
  blanco06: 'rgba(255,255,255,.06)',
  blanco08: 'rgba(255,255,255,.08)',
  blanco12: 'rgba(255,255,255,.12)',
  blanco60: 'rgba(255,255,255,.6)',
  blanco90: 'rgba(255,255,255,.9)',
}

// Colores de acento de plataformas de redes sociales (hover/focus de los iconos)
export const redesColor = {
  instagram: '#E1306C',
  facebook: '#4C8BF5',
  tiktok: '#25F4EE',
}
