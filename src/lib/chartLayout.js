import { axisTicks } from './cosecha.js';

// Especificaciones de marca de la guia de visualizacion.
export const GROSOR_MAX = 24;   // una barra nunca llena su banda: el resto es aire
export const RADIO = 4;         // punta redondeada, base cuadrada
export const PAD = { top: 22, right: 10, bottom: 30, left: 46 };
export const ALTO_PLOT = 200;
const ANCHO_ROTULO = 46;        // ancho reservado para "13 feb" mas aire

/**
 * Geometria del grafico de columnas. Va aparte del componente para poder
 * verificar numericamente que los rotulos no se pisan y que nada desborda.
 */
export const columnLayout = ({ width, values }) => {
  const count = values.length;
  const plotW = Math.max(40, width - PAD.left - PAD.right);
  const alto = ALTO_PLOT + PAD.top + PAD.bottom;
  const { max, ticks } = axisTicks(count ? Math.max(...values) : 0);

  const banda = count ? plotW / count : plotW;
  // El grosor nunca pasa el 80% de la banda: asi queda siempre aire entre
  // barras vecinas (el separador de la guia) incluso con 90 dias en 320px,
  // donde `banda - 6` daria negativo y las barras se montarian entre si.
  const grosor = Math.min(GROSOR_MAX, Math.max(1, banda - 6), banda * 0.8);

  return {
    plotW,
    alto,
    banda,
    grosor,
    max,
    ticks,
    // un rotulo cada `paso` columnas, para que no se toquen
    paso: Math.max(1, Math.ceil(ANCHO_ROTULO / banda)),
    y: (v) => PAD.top + ALTO_PLOT - (v / max) * ALTO_PLOT,
    centro: (i) => PAD.left + banda * (i + 0.5),
    anchoRotulo: ANCHO_ROTULO,
  };
};

export const barPath = (x, y, w, h) => {
  const r = Math.min(RADIO, w / 2, h);
  const base = y + h;
  return `M${x},${base}L${x},${y + r}Q${x},${y} ${x + r},${y}L${x + w - r},${y}Q${x + w},${y} ${x + w},${y + r}L${x + w},${base}Z`;
};

/** Centro del tooltip, sin que se salga por los costados. */
export const clampTooltip = (x, width, mitad = 90) =>
  Math.min(Math.max(x, mitad), Math.max(mitad, width - mitad));
