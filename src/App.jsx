import { useMemo, useState } from 'react';
import {
  RUT_RE,
  buildDays,
  buildSpecies,
  buildStats,
  foldTail,
  formatInt,
  formatKg,
  parseRutList,
} from './lib/cosecha.js';
import { useCosecha } from './lib/useCosecha.js';
import { ColumnChart } from './components/ColumnChart.jsx';
import { RankedBars } from './components/RankedBars.jsx';
import { DayDialog } from './components/DayDialog.jsx';
import { Hero, StatTile } from './components/StatTile.jsx';

const DEFAULT_RUTS = ['10594465-9', '11429466-7', '11594901-2', '11707665-2'];

const usePersistedRuts = () => {
  const [ruts, setRuts] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('rutdvArray') ?? 'null');
      return Array.isArray(saved) && saved.length ? saved : DEFAULT_RUTS;
    } catch {
      return DEFAULT_RUTS;
    }
  });

  return [
    ruts,
    (next) => {
      setRuts(next);
      try {
        localStorage.setItem('rutdvArray', JSON.stringify(next));
      } catch { /* sin localStorage: queda solo en memoria */ }
    },
  ];
};

const haceRato = (ts) => {
  if (!ts) return null;
  const min = Math.floor((Date.now() - ts) / 60000);
  if (min < 1) return 'recien';
  if (min < 60) return `hace ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `hace ${h} h`;
  return `hace ${Math.floor(h / 24)} d`;
};

const App = () => {
  const [ruts, setRuts] = usePersistedRuts();
  const rutKey = ruts.join(',');
  const { workers, errors, cachedAt, loading, stale, slow, error, refetch } = useCosecha(rutKey);

  const [foco, setFoco] = useState('');       // '' = todos
  const [draft, setDraft] = useState(() => ruts.join(', '));
  const [dia, setDia] = useState(null);

  const activos = useMemo(
    () => (foco ? workers.filter((w) => w.rutdv === foco) : workers),
    [workers, foco],
  );
  const days = useMemo(() => buildDays(activos), [activos]);
  const species = useMemo(() => foldTail(buildSpecies(activos)), [activos]);
  const stats = useMemo(() => buildStats(activos, days), [activos, days]);

  const unico = activos.length === 1 ? activos[0] : null;
  const invalidos = parseRutList(draft).filter((r) => !RUT_RE.test(r));

  const aplicar = () => {
    const limpios = parseRutList(draft);
    setDraft(limpios.join(', '));
    if (limpios.join(',') === rutKey) refetch();
    else setRuts(limpios);
  };

  const primeraCarga = loading && !stale && !workers.length;

  return (
    <div className="app">
      <header className="cabecera">
        <div>
          <h1>Cosecha arándanos</h1>
          <p className="sub">
            Temporada 2026 · Frutos La Aguada
            {cachedAt && <> · actualizado {haceRato(cachedAt)}</>}
          </p>
        </div>
        <button type="button" className="btn btn-icono" onClick={refetch} disabled={loading}>
          {loading ? 'Actualizando…' : '↻ Actualizar'}
        </button>
      </header>

      {error && (
        <div className="aviso aviso-error" role="alert">
          <span>No se pudieron cargar los datos: {error}</span>
          {stale && <span className="aviso-nota">Se muestran los últimos datos guardados.</span>}
          <button type="button" className="btn btn-chico" onClick={refetch}>
            Reintentar
          </button>
        </div>
      )}

      {primeraCarga ? (
        <div className="cargando">
          <span className="spinner" aria-hidden="true" />
          Cargando cosecha…
          {slow && <span className="hint">el servidor estaba dormido, puede tardar hasta un minuto</span>}
        </div>
      ) : (
        <main className={loading && stale ? 'revalidando' : undefined}>
          {/* una sola fila de filtros, sobre todo lo que acota */}
          <div className="filtros">
            <label>
              Trabajador
              <select value={foco} onChange={(e) => setFoco(e.target.value)}>
                <option value="">Todos ({workers.length})</option>
                {workers.map((w) => (
                  <option key={w.rutdv} value={w.rutdv}>
                    {w.name}
                  </option>
                ))}
              </select>
            </label>

            <details className="editor">
              <summary>RUTs ({ruts.length})</summary>
              <div className="editor-cuerpo">
                <textarea
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  rows={3}
                  spellCheck={false}
                  autoComplete="off"
                  autoCapitalize="none"
                  aria-label="RUTs separados por coma"
                />
                {invalidos.length > 0 && (
                  <p className="editor-aviso">Formato inválido: {invalidos.join(', ')}</p>
                )}
                <button type="button" className="btn" onClick={aplicar} disabled={loading}>
                  Aplicar
                </button>
              </div>
            </details>
          </div>

          {errors.length > 0 && (
            <ul className="aviso aviso-ojo">
              {errors.map((e) => (
                <li key={e.rutdv}>
                  <code>{e.rutdv}</code> {e.error}
                </li>
              ))}
            </ul>
          )}

          {!activos.length ? (
            <p className="vacio">No hay datos de cosecha para estos RUTs.</p>
          ) : (
            <>
              <section className="kpis">
                <Hero
                  label={unico ? `Kilos de ${unico.name}` : 'Kilos totales'}
                  value={formatKg(stats.totalKilos)}
                  sub={`${formatInt(stats.totalBoxes)} cajas`}
                />
                <StatTile label="Días de cosecha" value={formatInt(stats.days)} />
                <StatTile
                  label={unico ? 'Promedio por día' : 'Trabajadores'}
                  value={unico ? formatKg(stats.avgPerDay) : formatInt(stats.workers)}
                  sub={unico ? undefined : `${formatKg(stats.avgPerDay)} por día`}
                />
                <StatTile
                  label="Mejor día"
                  value={stats.bestDay ? formatKg(stats.bestDay.kilos) : '—'}
                  sub={stats.bestDay?.date}
                />
              </section>

              <section className="tarjeta">
                <h2>Kilos por día</h2>
                <p className="tarjeta-sub">Toca una columna para ver el detalle del día.</p>
                <ColumnChart days={days} onSelectDay={setDia} />
              </section>

              <section className="tarjeta">
                <h2>Kilos por especie</h2>
                <RankedBars items={species} total={stats.totalKilos} />
              </section>

              <section className="tarjeta">
                <h2>{unico ? 'Detalle de cosecha' : 'Detalle por día'}</h2>
                <div className="tabla-scroll">
                  {unico ? (
                    <table>
                      <thead>
                        <tr>
                          <th>Fecha</th>
                          <th>Sem.</th>
                          <th>Especie</th>
                          <th className="num">Cajas</th>
                          <th className="num">Kilos</th>
                        </tr>
                      </thead>
                      <tbody>
                        {[...unico.rows]
                          .sort((a, b) => a.iso.localeCompare(b.iso))
                          .map((r, i) => (
                            <tr key={`${r.iso}-${r.species}-${i}`}>
                              <td>{r.date}</td>
                              <td>{r.week ?? '—'}</td>
                              <td>{r.species}</td>
                              <td className="num">{r.boxes}</td>
                              <td className="num">{r.kilos.toFixed(2)}</td>
                            </tr>
                          ))}
                      </tbody>
                      <tfoot>
                        <tr>
                          <th colSpan={3}>Total</th>
                          <th className="num">{formatInt(stats.totalBoxes)}</th>
                          <th className="num">{stats.totalKilos.toFixed(2)}</th>
                        </tr>
                      </tfoot>
                    </table>
                  ) : (
                    <table>
                      <thead>
                        <tr>
                          <th>Fecha</th>
                          <th className="num">Kilos</th>
                          <th className="num">Cajas</th>
                          <th className="num">Trabajadores</th>
                        </tr>
                      </thead>
                      <tbody>
                        {days.map((d) => (
                          <tr key={d.iso} onClick={() => setDia(d)} className="clicable">
                            <td>{d.date}</td>
                            <td className="num">{d.kilos.toFixed(2)}</td>
                            <td className="num">{d.boxes}</td>
                            <td className="num">{d.workers.length}</td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot>
                        <tr>
                          <th>Total</th>
                          <th className="num">{stats.totalKilos.toFixed(2)}</th>
                          <th className="num">{formatInt(stats.totalBoxes)}</th>
                          <th />
                        </tr>
                      </tfoot>
                    </table>
                  )}
                </div>
              </section>
            </>
          )}
        </main>
      )}

      {dia && <DayDialog day={dia} onClose={() => setDia(null)} />}
    </div>
  );
};

export default App;
