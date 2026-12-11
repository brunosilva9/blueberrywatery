/**
 * Cache de respuestas en localStorage, para no repetir peticiones.
 *
 * El almacenamiento y el reloj se inyectan para poder testear el vencimiento
 * sin esperar y sin navegador.
 */
export const CACHE_KEY = 'cosecha:cache:v1';
export const CACHE_TTL = 10 * 60 * 1000;   // mismo horizonte que el cache del proxy
export const MAX_ENTRADAS = 5;

const leerTodo = (storage) => {
  try {
    const crudo = storage?.getItem(CACHE_KEY);
    const todo = crudo ? JSON.parse(crudo) : {};
    return todo && typeof todo === 'object' ? todo : {};
  } catch {
    return {};   // JSON corrupto o storage bloqueado
  }
};

export const readCache = (storage, key, now = Date.now()) => {
  const hit = leerTodo(storage)[key];
  if (!hit?.data || typeof hit.at !== 'number') return null;
  return { data: hit.data, at: hit.at, fresh: now - hit.at < CACHE_TTL };
};

export const writeCache = (storage, key, data, now = Date.now()) => {
  if (typeof storage?.setItem !== 'function') return false;
  try {
    const todo = leerTodo(storage);
    todo[key] = { data, at: now };
    // una entrada por combinacion de RUTs: guardamos las mas recientes
    const recientes = Object.entries(todo)
      .sort(([, a], [, b]) => (b?.at ?? 0) - (a?.at ?? 0))
      .slice(0, MAX_ENTRADAS);
    storage.setItem(CACHE_KEY, JSON.stringify(Object.fromEntries(recientes)));
    return true;
  } catch {
    return false;   // sin espacio o sin permiso: seguimos sin cache
  }
};
