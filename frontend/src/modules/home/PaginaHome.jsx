import { Container, Box } from "@mui/material";
import useDatos from "../../shared/useDatos";
import {
  obtenerPromociones,
  obtenerEventos,
  obtenerProductos,
  obtenerHeroSlides,
} from "../../services/publico";
import HeroSlider from "./HeroSlider";
import BloqueProductos from "./BloqueProductos";
import BloqueMarca from "./BloqueMarca";
import { idsPromocionesEnSlides } from "./heroSlides";
import InfoTienda from "../tienda/InfoTienda";
import BannerPromociones from "../promociones/BannerPromociones";
import ListaEventos from "../eventos/ListaEventos";

const contenedor = { maxWidth: 1600, px: { xs: 2, sm: 3, lg: 4 } };

export default function PaginaHome() {
  // El Hero se configura en el admin (GET /api/hero-slides); los bloques inferiores cargan sus propias fuentes
  const hero = useDatos((s) => obtenerHeroSlides(s), []);
  const promociones = useDatos((s) => obtenerPromociones({ limite: 8 }, s), []);
  const eventos = useDatos((s) => obtenerEventos({ limite: 4 }, s), []);
  const destacados = useDatos(
    (s) => obtenerProductos({ destacado: true, limite: 10 }, s),
    [],
  );

  const slides = hero.datos?.datos ?? [];
  const idsHero = idsPromocionesEnSlides(slides);
  const hayPromos = (promociones.datos?.datos ?? []).some(
    (p) => !idsHero.includes(p.id),
  );

  return (
    <>
      <HeroSlider slides={slides} cargando={hero.cargando} error={hero.error} />
      <Container maxWidth={false} sx={contenedor}>
        <BloqueProductos
          id="novedades"
          titulo="Novedades"
          subtitulo="Lo último que llegó a la tienda"
          params={{ orden: "recientes", limite: 10 }}
          enlace="/buscar?orden=recientes"
        />
      </Container>
      <Container maxWidth={false} sx={contenedor}>
        {/* Promociones (sin repetir las del Hero) junto a Destacados; apiladas en móvil/tablet */}
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: {
              xs: "minmax(0, 1fr)",
              lg: hayPromos
                ? "minmax(0, 1fr) minmax(0, 2fr)"
                : "minmax(0, 1fr)",
            },
            columnGap: 4,
            alignItems: "start",
          }}
        >
          <BannerPromociones
            estado={promociones}
            excluir={idsHero}
            limite={3}
            compacto
          />
          <BloqueProductos
            id="destacados"
            titulo="Destacados"
            subtitulo="Selección recomendada por MotoPlanet"
            estado={destacados}
          />
        </Box>
        {/* Eventos y Visítanos en una sola fila en escritorio; apiladas en móvil/tablet */}
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: {
              xs: "minmax(0, 1fr)",
              lg: "repeat(2, minmax(0, 1fr))",
            },
            columnGap: 4,
            alignItems: "start",
          }}
        >
          <InfoTienda />
          <ListaEventos estado={eventos} />
        </Box>
      </Container>
      <BloqueMarca />
    </>
  );
}
