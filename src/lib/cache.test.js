import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CACHE_KEY, CACHE_TTL, MAX_ENTRADAS, readCache, writeCache } from './cache.js';

const memoria = (inicial = {}) => {
  const mapa = new Map(Object.entries(inicial));
  return {
    getItem: (k) => (mapa.has(k) ? mapa.get(k) : null),
    setItem: (k, v) => mapa.set(k, String(v)),
    _raw: () => mapa,
  };
};

const datos = { workers: [{ name: 'OSCAR' }], errors: [], fetchedAt: 'x' };

test('lo recien escrito se lee fresco', () => {
  const s = memoria();
  writeCache(s, 'a,b', datos, 1000);
  const hit = readCache(s, 'a,b', 1000);
  assert.deepEqual(hit.data, datos);
  assert.equal(hit.fresh, true);
});

test('vence exactamente al cumplirse el TTL', () => {
  const s = memoria();
  writeCache(s, 'a', datos, 0);
  assert.equal(readCache(s, 'a', CACHE_TTL - 1).fresh, true);
  assert.equal(readCache(s, 'a', CACHE_TTL).fresh, false);
});

test('vencido sigue devolviendo los datos, para mostrarlos mientras revalida', () => {
  const s = memoria();
  writeCache(s, 'a', datos, 0);
  const hit = readCache(s, 'a', CACHE_TTL * 5);
  assert.deepEqual(hit.data, datos);
  assert.equal(hit.fresh, false);
});

test('cada combinacion de RUTs es su propia entrada', () => {
  const s = memoria();
  writeCache(s, 'a,b', { marca: 1 }, 10);
  writeCache(s, 'a,c', { marca: 2 }, 20);
  assert.equal(readCache(s, 'a,b', 20).data.marca, 1);
  assert.equal(readCache(s, 'a,c', 20).data.marca, 2);
  assert.equal(readCache(s, 'z', 20), null);
});

test('conserva solo las entradas mas recientes', () => {
  const s = memoria();
  for (let i = 0; i < MAX_ENTRADAS + 4; i += 1) writeCache(s, `k${i}`, { i }, i * 1000);
  const guardadas = Object.keys(JSON.parse(s.getItem(CACHE_KEY)));
  assert.equal(guardadas.length, MAX_ENTRADAS);
  assert.ok(guardadas.includes(`k${MAX_ENTRADAS + 3}`), 'perdio la mas nueva');
  assert.ok(!guardadas.includes('k0'), 'conservo la mas vieja');
});

test('aguanta JSON corrupto sin tirar la app', () => {
  const s = memoria({ [CACHE_KEY]: '{esto no es json' });
  assert.equal(readCache(s, 'a'), null);
  assert.equal(writeCache(s, 'a', datos, 1), true);
  assert.deepEqual(readCache(s, 'a', 1).data, datos);
});

test('aguanta entradas sin forma esperada', () => {
  const s = memoria({ [CACHE_KEY]: JSON.stringify({ a: null, b: { at: 'ayer' }, c: { data: 1 } }) });
  assert.equal(readCache(s, 'a'), null);
  assert.equal(readCache(s, 'b'), null);
  assert.equal(readCache(s, 'c'), null);
});

test('sin localStorage no explota', () => {
  assert.equal(readCache(undefined, 'a'), null);
  assert.equal(writeCache(undefined, 'a', datos), false);
  const bloqueado = {
    getItem: () => { throw new Error('bloqueado'); },
    setItem: () => { throw new Error('bloqueado'); },
  };
  assert.equal(readCache(bloqueado, 'a'), null);
  assert.equal(writeCache(bloqueado, 'a', datos), false);
});
