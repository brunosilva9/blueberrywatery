import { useState } from 'react';
import { formatInt, formatKg, shortDate } from '../lib/cosecha.js';
import { ALTO_PLOT, PAD, barPath, clampTooltip, columnLayout } from '../lib/chartLayout.js';
import { useChartWidth } from './useChartWidth.js';

/**
 * Kilos por dia. Una sola serie, asi que va en un unico tono secuencial y sin
 * leyenda: el titulo de la tarjeta ya dice que se grafica.
 */
export const ColumnChart = ({ days, onSelectDay }) => {
  const [ref, width] = useChartWidth();
  const [activo, setActivo] = useState(null);

  if (!days.length) return <p className="vacio">Sin dias con cosecha.</p>;

  const { plotW, alto, banda, grosor, ticks, paso, y, centro } = columnLayout({
    width,
    values: days.map((d) => d.kilos),
  });

  const iMax = days.reduce((mejor, d, i) => (d.kilos > days[mejor].kilos ? i : mejor), 0);

  const dia = activo === null ? null : days[activo];

  return (
    <div className="chart" ref={ref}>
      <svg
        width={width}
        height={alto}
        role="img"
        aria-label={`Kilos cosechados por dia, ${days.length} dias. Maximo ${formatKg(days[iMax].kilos)} el ${days[iMax].date}.`}
      >
        {ticks.map((t) => (
          <g key={t}>
            <line
              x1={PAD.left}
              x2={PAD.left + plotW}
              y1={y(t)}
              y2={y(t)}
              className={t === 0 ? 'eje' : 'grilla'}
            />
            <text x={PAD.left - 8} y={y(t)} className="tick" textAnchor="end" dominantBaseline="middle">
              {formatInt(t)}
            </text>
          </g>
        ))}

        {days.map((d, i) => {
          const h = Math.max(1, PAD.top + ALTO_PLOT - y(d.kilos));
          const x = centro(i) - grosor / 2;
          return (
            <g key={d.iso}>
              <path d={barPath(x, y(d.kilos), grosor, h)} className="barra" />
              {i === iMax && (
                <text x={centro(i)} y={y(d.kilos) - 7} className="valor" textAnchor="middle">
                  {formatInt(Math.round(d.kilos))}
                </text>
              )}
              {i % paso === 0 && (
                <text x={centro(i)} y={alto - 10} className="tick" textAnchor="middle">
                  {shortDate(d.iso)}
                </text>
              )}
              {/* blanco de impacto: toda la banda, mas ancho que la marca */}
              <rect
                x={centro(i) - banda / 2}
                y={PAD.top}
                width={banda}
                height={ALTO_PLOT}
                className="impacto"
                tabIndex={0}
                role="button"
                aria-label={`${d.date}: ${formatKg(d.kilos)}, ${d.boxes} cajas, ${d.workers.length} trabajadores`}
                onPointerEnter={() => setActivo(i)}
                onPointerLeave={() => setActivo((a) => (a === i ? null : a))}
                onFocus={() => setActivo(i)}
                onBlur={() => setActivo((a) => (a === i ? null : a))}
                onClick={() => onSelectDay?.(d)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectDay?.(d);
                  }
                }}
              />
            </g>
          );
        })}
      </svg>

      {dia && (
        <div
          className="tooltip"
          style={{
            left: `${clampTooltip(centro(activo), width)}px`,
            top: `${y(dia.kilos) - 14}px`,
          }}
          role="status"
        >
          <strong>{formatKg(dia.kilos)}</strong>
          <span>{dia.date}</span>
          <span>
            {dia.boxes} cajas · {dia.workers.length} {dia.workers.length === 1 ? 'trabajador' : 'trabajadores'}
          </span>
        </div>
      )}
    </div>
  );
};
