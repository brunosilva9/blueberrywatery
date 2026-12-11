import { useEffect, useRef, useState } from 'react';

/**
 * Ancho real del contenedor, para dibujar el SVG en pixeles verdaderos en vez
 * de escalar un viewBox fijo (escalar deforma el tamano del texto).
 */
export const useChartWidth = (fallback = 680) => {
  const ref = useRef(null);
  const [width, setWidth] = useState(fallback);

  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;

    const medir = () => setWidth(Math.max(240, Math.round(el.clientWidth)));
    medir();

    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', medir);
      return () => window.removeEventListener('resize', medir);
    }

    const ro = new ResizeObserver(medir);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return [ref, width];
};
