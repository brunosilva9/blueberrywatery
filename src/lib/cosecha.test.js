import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  axisTicks,
  buildDays,
  buildSpecies,
  buildStats,
  foldTail,
  parseRutList,
  shortDate,
} from './cosecha.js';

const fila = (iso, kilos, species = 'DRAPER', boxes = 10, week = 7) => ({
  week,
  date: iso.split('-').reverse().join('/'),
  iso,
  boxes,
  species,
  kilos,
});

const workers = [
  { rutdv: '1-9', name: 'OSCAR', total: 30, rows: [fila('2026-02-20', 10), fila('2026-02-13', 20, 'CARGO')] },
  { rutdv: '2-7', name: 'JORGE', total: 15, rows: [fila('2026-02-13', 5), fila('2026-02-03', 10, 'LEGACY')] },
];

test('buildDays ordena cronologicamente, no alfabeticamente', () => {
  const days = buildDays(workers);
  assert.deepEqual(
    days.map((d) => d.iso),
    ['2026-02-03', '2026-02-13', '2026-02-20'],
  );
});

test('buildDays suma los kilos del dia y lista a cada trabajador una vez', () => {
  const [, trece] = buildDays(workers);
  assert.equal(trece.kilos, 25);
  assert.deepEqual(trece.workers, [
    { name: 'OSCAR', kilos: 20 },
    { name: 'JORGE', kilos: 5 },
  ]);
});

test('el total por dias cuadra con la suma por trabajador', () => {
  const days = buildDays(workers);
  const stats = buildStats(workers, days);
  assert.equal(stats.totalKilos, 45);
  assert.equal(
    stats.totalKilos,
    workers.reduce((s, w) => s + w.total, 0),
  );
  assert.equal(stats.days, 3);
  assert.equal(stats.workers, 2);
  assert.equal(stats.avgPerDay, 15);
  assert.equal(stats.bestDay.iso, '2026-02-13');
});

test('buildStats no divide por cero sin datos', () => {
  const stats = buildStats([], []);
  assert.equal(stats.avgPerDay, 0);
  assert.equal(stats.bestDay, null);
  assert.equal(stats.totalKilos, 0);
});

test('buildSpecies ordena de mayor a menor', () => {
  assert.deepEqual(
    buildSpecies(workers).map((e) => [e.species, e.kilos]),
    [
      ['CARGO', 20],
      ['DRAPER', 15],
      ['LEGACY', 10],
    ],
  );
});

test('foldTail pliega la cola en Otras sin perder kilos', () => {
  const items = Array.from({ length: 9 }, (_, i) => ({ species: `E${i}`, kilos: 10 - i, boxes: 1 }));
  const plegado = foldTail(items, 6);
  assert.equal(plegado.length, 6);
  assert.equal(plegado.at(-1).species, 'Otras');
  assert.equal(plegado.at(-1).folded, 4);
  assert.equal(
    plegado.reduce((s, i) => s + i.kilos, 0),
    items.reduce((s, i) => s + i.kilos, 0),
  );
});

test('foldTail no toca listas que ya caben', () => {
  const items = [{ species: 'A', kilos: 1, boxes: 1 }];
  assert.equal(foldTail(items, 6), items);
});

test('parseRutList limpia puntos, comillas y duplicados', () => {
  assert.deepEqual(parseRutList(' 10.594.465-9 , "11429466-7"\n11429466-7 ; '), [
    '10594465-9',
    '11429466-7',
  ]);
});

test('parseRutList normaliza la K del digito verificador', () => {
  assert.deepEqual(parseRutList('12345678-K'), ['12345678-k']);
});

test('axisTicks da pasos redondos y un techo sobre el maximo', () => {
  const { max, ticks } = axisTicks(273.97);
  assert.ok(max >= 273.97);
  assert.deepEqual(ticks, [0, 100, 200, 300]);
  assert.equal(max, 300);
});

test('axisTicks aguanta cero y valores chicos', () => {
  assert.deepEqual(axisTicks(0), { max: 1, ticks: [0, 1] });
  const { max } = axisTicks(3);
  assert.ok(max >= 3 && max <= 4);
});

test('shortDate traduce el mes', () => {
  assert.equal(shortDate('2026-02-13'), '13 feb');
  assert.equal(shortDate('2026-12-01'), '1 dic');
});
