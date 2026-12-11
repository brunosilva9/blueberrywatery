import { useCallback, useEffect, useRef, useState } from 'react';
import { readCache as leerCache, writeCache as escribirCache } from './cache.js';

const API_BASE = import.meta.env.VITE_API_BASE ?? 'https://blueberry-proxy.onrender.com';
const SLOW_HINT_MS = 6000;

const readCache = (key) => leerCache(globalThis.localStorage, key);
const writeCache = (key, data) => escribirCache(globalThis.localStorage, key, data);

/**
 * Peticiones en vuelo compartidas, a nivel de modulo.
 *
 * React en StrictMode corre cada efecto dos veces en desarrollo. Sin esto el
 * primer render dispara dos peticiones identicas. Y a proposito no le pasamos
 * un AbortSignal: si el primer efecto abortara, el segundo heredaria la
 * peticion ya cancelada y se quedaria cargando para siempre. La dejamos
 * terminar, que llena el cache, y cada consumidor ignora el resultado si ya
 * se desmonto.
 */
const inFlight = new Map();

const fetchCosecha = (rutKey) => {
  const enVuelo = inFlight.get(rutKey);
  if (enVuelo) return enVuelo;

  const url = `${API_BASE}/cosecha?ruts=${encodeURIComponent(rutKey)}`;
  const task = fetch(url)
    .then((res) => {
      if (!res.ok) throw new Error(`el proxy respondio ${res.status}`);
      return res.json();
    })
    .finally(() => inFlight.delete(rutKey));

  inFlight.set(rutKey, task);
  return task;
};

const VACIO = { workers: [], errors: [], fetchedAt: null };
const sinDatos = (loading) => ({ ...VACIO, loading, stale: false, cachedAt: null, error: null });

/**
 * Trae la cosecha de una lista de RUTs con las menos peticiones posibles:
 * sirve desde localStorage, sale a la red solo si el cache vencio o si se pide
 * refrescar a mano, y mantiene los datos viejos en pantalla mientras revalida.
 */
export const useCosecha = (rutKey) => {
  const [state, setState] = useState(() => {
    const hit = rutKey ? readCache(rutKey) : null;
    if (!hit) return sinDatos(Boolean(rutKey));
    return { ...hit.data, loading: !hit.fresh, stale: !hit.fresh, cachedAt: hit.at, error: null };
  });
  const [slow, setSlow] = useState(false);
  const [tick, setTick] = useState(0);
  const tickAplicado = useRef(0);

  useEffect(() => {
    if (!rutKey) {
      setState(sinDatos(false));
      return undefined;
    }

    let cancelado = false;
    const hit = readCache(rutKey);
    // Se mide contra el tick, no contra un ref de un solo uso: asi el segundo
    // pase de StrictMode tambien fuerza, en vez de caer de vuelta al cache.
    const forzado = tick !== tickAplicado.current;

    if (hit?.fresh && !forzado) {
      setState({ ...hit.data, loading: false, stale: false, cachedAt: hit.at, error: null });
      return undefined;
    }

    setState((prev) => ({
      ...(hit ? { ...hit.data, cachedAt: hit.at } : prev),
      loading: true,
      stale: Boolean(hit),
      error: null,
    }));

    const timer = setTimeout(() => {
      if (!cancelado) setSlow(true);
    }, SLOW_HINT_MS);

    fetchCosecha(rutKey)
      .then((data) => {
        writeCache(rutKey, data);
        tickAplicado.current = tick;
        if (!cancelado) {
          setState({ ...data, loading: false, stale: false, cachedAt: Date.now(), error: null });
        }
      })
      .catch((err) => {
        console.error('Error al cargar la cosecha:', err);
        if (!cancelado) {
          setState((prev) => ({ ...prev, loading: false, stale: Boolean(hit), error: err.message }));
        }
      })
      .finally(() => {
        clearTimeout(timer);
        if (!cancelado) setSlow(false);
      });

    return () => {
      cancelado = true;
      clearTimeout(timer);
    };
  }, [rutKey, tick]);

  const refetch = useCallback(() => setTick((n) => n + 1), []);

  return { ...state, slow, refetch };
};
