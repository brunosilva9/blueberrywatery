// Agregaciones y formato. Todo funciones puras, sin React: se testean con
// `node --test src/lib`.

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

const round2 = (n) => Math.round(n * 100) / 100;

export const formatKg = (n) =>
  `${n.toLocaleString('es-CL', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} kg`;

export const formatInt = (n) => n.toLocaleString('es-CL');

/** "2026-02-13" -> "13 feb" */
export const shortDate = (iso) => {
  const [, mes, dia] = iso.split('-');
  return `${Number(dia)} ${MESES[Number(mes) - 1]}`;
};

/** Limpia el texto del editor de RUTs: separa, normaliza y deduplica. */
export const parseRutList = (text) => [
  ...new Set(
    String(text)
      .split(/[,\n;]+/)
      .map((r) => r.replace(/[.'"\s]/g, '').trim().toLowerCase())
      .filter(Boolean),
  ),
];

export const RUT_RE = /^\d{7,8}-[\dk]$/;

/** Un dia por fila, ordenado cronologicamente, con el desglose por trabajador. */
export const buildDays = (workers) => {
  const porDia = new Map();

  workers.forEach((worker) => {
    worker.rows.forEach((row) => {
      if (!porDia.has(row.iso)) {
        porDia.set(row.iso, { iso: row.iso, date: row.date, kilos: 0, boxes: 0, porTrabajador: new Map() });
      }
      const dia = porDia.get(row.iso);
      dia.kilos += row.kilos;
      dia.boxes += row.boxes;
      dia.porTrabajador.set(worker.name, round2((dia.porTrabajador.get(worker.name) ?? 0) + row.kilos));
    });
  });

  return [...porDia.values()]
    .sort((a, b) => a.iso.localeCompare(b.iso)) // iso es YYYY-MM-DD: ordena como texto
    .map((dia) => ({
      iso: dia.iso,
      date: dia.date,
      kilos: round2(dia.kilos),
      boxes: dia.boxes,
      workers: [...dia.porTrabajador.entries()]
        .map(([name, kilos]) => ({ name, kilos }))
        .sort((a, b) => b.kilos - a.kilos),
    }));
};

/** Kilos por especie, de mayor a menor. */
export const buildSpecies = (workers) => {
  const porEspecie = new Map();
  workers.forEach((worker) =>
    worker.rows.forEach((row) => {
      const especie = row.species || 'Sin especie';
      const acc = porEspecie.get(especie) ?? { species: especie, kilos: 0, boxes: 0 };
      acc.kilos += row.kilos;
      acc.boxes += row.boxes;
      porEspecie.set(especie, acc);
    }),
  );

  return [...porEspecie.values()]
    .map((e) => ({ ...e, kilos: round2(e.kilos) }))
    .sort((a, b) => b.kilos - a.kilos || a.species.localeCompare(b.species));
};

/**
 * Deja las primeras `max` categorias y pliega la cola en "Otras".
 * La guia de visualizacion prohibe generar colores nuevos pasadas las series
 * soportadas; plegar la cola es la salida correcta.
 */
export const foldTail = (items, max = 6, label = 'Otras') => {
  if (items.length <= max) return items;
  const cabeza = items.slice(0, max - 1);
  const cola = items.slice(max - 1);
  return [
    ...cabeza,
    {
      species: label,
      kilos: round2(cola.reduce((s, i) => s + i.kilos, 0)),
      boxes: cola.reduce((s, i) => s + i.boxes, 0),
      folded: cola.length,
    },
  ];
};

/** Numeros de cabecera. */
export const buildStats = (workers, days) => {
  const totalKilos = round2(days.reduce((s, d) => s + d.kilos, 0));
  const totalBoxes = days.reduce((s, d) => s + d.boxes, 0);
  const best = days.reduce((mejor, d) => (!mejor || d.kilos > mejor.kilos ? d : mejor), null);

  return {
    totalKilos,
    totalBoxes,
    days: days.length,
    workers: workers.length,
    avgPerDay: days.length ? round2(totalKilos / days.length) : 0,
    bestDay: best,
  };
};

/**
 * Ticks redondos para el eje: `cuantos` cortes y un techo limpio.
 * Devuelve el maximo del eje junto a los valores, para que las barras se
 * midan contra el mismo techo que rotulan los ticks.
 */
export const axisTicks = (maxValue, cuantos = 4) => {
  if (!(maxValue > 0)) return { max: 1, ticks: [0, 1] };

  const crudo = maxValue / cuantos;
  const magnitud = 10 ** Math.floor(Math.log10(crudo));
  const paso = [1, 2, 2.5, 5, 10].map((m) => m * magnitud).find((p) => p >= crudo) ?? 10 * magnitud;
  const max = Math.ceil(maxValue / paso) * paso;

  const ticks = [];
  for (let v = 0; v <= max + paso / 2; v += paso) ticks.push(round2(v));
  return { max, ticks };
};
