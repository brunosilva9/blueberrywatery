import { formatKg } from '../lib/cosecha.js';

/**
 * Barras horizontales ordenadas: compara las partes entre si mejor que un
 * anillo. Una sola serie, un solo tono, el valor en la punta y el nombre en la
 * fila. El porcentaje va al tooltip, porque el rotulo de una barra es un numero.
 */
export const RankedBars = ({ items, total }) => {
  if (!items.length) return <p className="vacio">Sin especies registradas.</p>;

  const max = Math.max(...items.map((i) => i.kilos));

  return (
    <ul className="ranked">
      {items.map((item) => {
        const share = total ? Math.round((item.kilos / total) * 100) : 0;
        return (
          <li key={item.species}>
            <span className="ranked-nombre" title={item.folded ? `${item.folded} especies agrupadas` : undefined}>
              {item.species}
            </span>
            <span
              className="ranked-pista"
              tabIndex={0}
              role="img"
              aria-label={`${item.species}: ${formatKg(item.kilos)}, ${share}% del total, ${item.boxes} cajas`}
            >
              <span className="ranked-barra" style={{ width: `${Math.max(2, (item.kilos / max) * 100)}%` }} />
              <span className="ranked-detalle">
                {share}% · {item.boxes} cajas
              </span>
            </span>
            <span className="ranked-valor">{formatKg(item.kilos)}</span>
          </li>
        );
      })}
    </ul>
  );
};
