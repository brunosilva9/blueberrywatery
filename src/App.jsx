import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import './App.css';

const API_BASE = import.meta.env.VITE_API_BASE ?? 'https://blueberry-proxy.onrender.com';
const SLOW_HINT_MS = 6000;

const DEFAULT_RUTS = ['10594465-9', '11429466-7', '11594901-2', '11707665-2'];

const kg = (n) => `${n.toFixed(2)} kg`;

const usePersistedRuts = () => {
  const [ruts, setRuts] = useState(() => {
    try {
      const saved = localStorage.getItem('rutdvArray');
      const parsed = saved ? JSON.parse(saved) : null;
      return Array.isArray(parsed) && parsed.length ? parsed : DEFAULT_RUTS;
    } catch {
      return DEFAULT_RUTS;
    }
  });

  const update = useCallback((next) => {
    setRuts(next);
    localStorage.setItem('rutdvArray', JSON.stringify(next));
  }, []);

  return [ruts, update];
};

// Una sola peticion al proxy: el espaciado entre consultas al sitio vive alla.
const useCosecha = (rutKey) => {
  const [state, setState] = useState({
    workers: [],
    errors: [],
    fetchedAt: null,
    loading: true,
    slow: false,
    error: null,
  });
  const [reloads, setReloads] = useState(0);
  const abortRef = useRef(null);

  useEffect(() => {
    if (!rutKey) {
      setState({ workers: [], errors: [], fetchedAt: null, loading: false, slow: false, error: null });
      return undefined;
    }

    const controller = new AbortController();
    abortRef.current = controller;
    setState((prev) => ({ ...prev, loading: true, slow: false, error: null }));

    const slowTimer = setTimeout(
      () => setState((prev) => (prev.loading ? { ...prev, slow: true } : prev)),
      SLOW_HINT_MS,
    );

    (async () => {
      try {
        const url = `${API_BASE}/cosecha?ruts=${encodeURIComponent(rutKey)}`;
        const response = await fetch(url, { signal: controller.signal });
        if (!response.ok) throw new Error(`El proxy respondio ${response.status}`);

        const { workers = [], errors = [], fetchedAt = null } = await response.json();
        setState({ workers, errors, fetchedAt, loading: false, slow: false, error: null });
      } catch (err) {
        if (err.name === 'AbortError') return;
        console.error('Error al cargar datos:', err);
        setState((prev) => ({ ...prev, loading: false, slow: false, error: err.message }));
      } finally {
        clearTimeout(slowTimer);
      }
    })();

    return () => {
      clearTimeout(slowTimer);
      controller.abort();
    };
  }, [rutKey, reloads]);

  const refetch = useCallback(() => setReloads((n) => n + 1), []);

  return { ...state, refetch };
};

// { iso: { date, totalWeight, workers: [nombres] } }
export const buildSummary = (workers) => {
  const summary = {};
  workers.forEach((worker) => {
    worker.rows.forEach((row) => {
      const day = (summary[row.iso] ??= { date: row.date, totalWeight: 0, workers: [] });
      day.totalWeight += row.kilos;
      if (!day.workers.includes(worker.name)) day.workers.push(worker.name);
    });
  });
  return summary;
};

const DayDetails = ({ day, onClose }) => {
  const ref = useRef(null);

  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  return (
    <dialog ref={ref} className="day-dialog" onClose={onClose}>
      <h5>Detalle del {day.date}</h5>
      <p>
        <strong>Kilos totales:</strong> {kg(day.totalWeight)}
      </p>
      <p>
        <strong>Trabajadores ({day.workers.length}):</strong> {day.workers.join(', ')}
      </p>
      <button type="button" className="btn btn-secondary" onClick={() => ref.current?.close()}>
        Cerrar
      </button>
    </dialog>
  );
};

const SummaryTable = ({ workers }) => {
  const summary = useMemo(() => buildSummary(workers), [workers]);
  const [selected, setSelected] = useState(null);

  // iso es YYYY-MM-DD, asi que ordena bien como texto
  const days = useMemo(() => Object.keys(summary).sort(), [summary]);
  const total = useMemo(
    () => days.reduce((sum, iso) => sum + summary[iso].totalWeight, 0),
    [days, summary],
  );

  if (!days.length) return <p className="empty">Sin datos de cosecha para estos RUTs.</p>;

  return (
    <>
      <table className="summary-table">
        <thead>
          <tr>
            <th>Fecha</th>
            <th>Kilos</th>
            <th>Trabajadores</th>
          </tr>
        </thead>
        <tbody>
          {days.map((iso) => (
            <tr key={iso} onClick={() => setSelected(iso)} title="Ver detalle">
              <td>{summary[iso].date}</td>
              <td>{summary[iso].totalWeight.toFixed(2)}</td>
              <td>{summary[iso].workers.length}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th>Total</th>
            <th>{total.toFixed(2)}</th>
            <th />
          </tr>
        </tfoot>
      </table>

      {selected && <DayDetails day={summary[selected]} onClose={() => setSelected(null)} />}
    </>
  );
};

const WorkerView = ({ workers }) => {
  const [rutdv, setRutdv] = useState('');
  const worker = workers.find((w) => w.rutdv === rutdv);

  return (
    <div className="worker-view">
      <select value={rutdv} onChange={(e) => setRutdv(e.target.value)} className="form-select">
        <option value="" disabled>
          Elige un trabajador
        </option>
        {workers.map((w) => (
          <option key={w.rutdv} value={w.rutdv}>
            {w.name}
          </option>
        ))}
      </select>

      {worker && (
        <div className="worker-details">
          <table>
            <thead>
              <tr>
                <th>Sem.</th>
                <th>Fecha</th>
                <th>Especie</th>
                <th>Cajas</th>
                <th>Kilos</th>
              </tr>
            </thead>
            <tbody>
              {worker.rows.map((row, i) => (
                <tr key={`${row.iso}-${row.species}-${i}`}>
                  <td>{row.week ?? '-'}</td>
                  <td>{row.date}</td>
                  <td>{row.species}</td>
                  <td>{row.boxes}</td>
                  <td>{row.kilos.toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <th colSpan={4}>Total</th>
                <th>{worker.total.toFixed(2)}</th>
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </div>
  );
};

const App = () => {
  const [view, setView] = useState('general');
  const [ruts, setRuts] = usePersistedRuts();
  const [draft, setDraft] = useState(() => ruts.join(', '));

  const rutKey = ruts.join(',');
  const { workers, errors, fetchedAt, loading, slow, error, refetch } = useCosecha(rutKey);

  const applyDraft = () => {
    const cleaned = [
      ...new Set(
        draft
          .split(/[,\n;]/)
          .map((r) => r.replace(/[.'"\s]/g, '').trim())
          .filter(Boolean),
      ),
    ];
    setDraft(cleaned.join(', '));
    if (cleaned.join(',') === rutKey) refetch();
    else setRuts(cleaned);
  };

  return (
    <div className="App">
      <div className="app-container">
        <header>
          <h1>Cosecha arandanos</h1>
          {fetchedAt && (
            <p className="fetched-at">
              Datos de {new Date(fetchedAt).toLocaleString('es-CL')}
            </p>
          )}
        </header>

        <div className="rut-editor">
          <label htmlFor="ruts">RUTs (separados por coma)</label>
          <textarea
            id="ruts"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            rows={3}
            spellCheck={false}
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="none"
          />
          <button type="button" className="btn btn-primary" onClick={applyDraft} disabled={loading}>
            {loading ? 'Cargando...' : 'Actualizar datos'}
          </button>
        </div>

        {loading && (
          <div className="loading">
            Cargando datos...
            {slow && <span className="hint"> el servidor estaba dormido, puede tardar ~50 s</span>}
          </div>
        )}

        {error && (
          <div className="error">
            No se pudieron cargar los datos: {error}
            <button type="button" className="btn btn-sm btn-outline-danger" onClick={refetch}>
              Reintentar
            </button>
          </div>
        )}

        {!loading && !error && (
          <>
            {errors.length > 0 && (
              <ul className="warnings">
                {errors.map((e) => (
                  <li key={e.rutdv}>
                    {e.rutdv}: {e.error}
                  </li>
                ))}
              </ul>
            )}

            <div className="view-selector">
              <select
                value={view}
                onChange={(e) => setView(e.target.value)}
                aria-label="Seleccionar vista"
                className="form-select"
              >
                <option value="general">Vista general</option>
                <option value="specific">Vista por trabajador</option>
              </select>
            </div>

            <div className="view-content">
              {view === 'general' ? (
                <SummaryTable workers={workers} />
              ) : (
                <WorkerView workers={workers} />
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default App;
