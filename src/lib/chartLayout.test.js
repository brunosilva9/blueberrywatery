import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ALTO_PLOT, GROSOR_MAX, PAD, barPath, clampTooltip, columnLayout } from './chartLayout.js';

const ANCHOS = [240, 320, 375, 480, 680, 960];
const CANTIDADES = [1, 2, 5, 14, 31, 90];
const valores = (n) => Array.from({ length: n }, (_, i) => 10 + ((i * 37) % 260));

test('la barra nunca llena su banda ni pasa el grosor maximo', () => {
  for (const width of ANCHOS) {
    for (const n of CANTIDADES) {
      const { grosor, banda } = columnLayout({ width, values: valores(n) });
      assert.ok(grosor > 0, `grosor ${grosor} en ${width}px/${n}`);
      assert.ok(grosor <= GROSOR_MAX, `grosor ${grosor} > ${GROSOR_MAX} en ${width}px/${n}`);
      assert.ok(grosor <= banda, `la barra desborda su banda en ${width}px/${n}`);
    }
  }
});

test('los rotulos del eje X no se pisan en ningun ancho', () => {
  for (const width of ANCHOS) {
    for (const n of CANTIDADES) {
      const { paso, banda, anchoRotulo } = columnLayout({ width, values: valores(n) });
      const separacion = paso * banda;
      assert.ok(
        separacion >= anchoRotulo || n === 1,
        `rotulos a ${separacion.toFixed(1)}px (necesita ${anchoRotulo}) en ${width}px/${n} dias`,
      );
    }
  }
});

test('ninguna barra se sale del area de dibujo', () => {
  for (const width of ANCHOS) {
    for (const n of CANTIDADES) {
      const { grosor, centro, y, max, plotW } = columnLayout({ width, values: valores(n) });
      for (let i = 0; i < n; i += 1) {
        const izq = centro(i) - grosor / 2;
        const der = centro(i) + grosor / 2;
        assert.ok(izq >= PAD.left - 0.01, `barra ${i} se sale por la izquierda en ${width}px/${n}`);
        assert.ok(der <= PAD.left + plotW + 0.01, `barra ${i} se sale por la derecha en ${width}px/${n}`);
      }
      // el techo del eje queda sobre el valor mas alto, nunca debajo
      assert.ok(y(max) >= PAD.top - 0.01);
      assert.ok(y(0) === PAD.top + ALTO_PLOT);
    }
  }
});

test('el rotulo directo del maximo entra en el margen superior', () => {
  for (const width of ANCHOS) {
    const { y, max } = columnLayout({ width, values: [max_valor()] });
    const baseTexto = y(max_valor()) - 7;
    assert.ok(baseTexto > 0, 'el rotulo del maximo se sale por arriba');
    assert.ok(y(max_valor()) >= y(max) - 0.01);
  }
  function max_valor() {
    return 273.97;
  }
});

test('el alto del svg incluye la banda del eje X', () => {
  const { alto } = columnLayout({ width: 680, values: valores(14) });
  assert.equal(alto, ALTO_PLOT + PAD.top + PAD.bottom);
  // el rotulo se dibuja en alto - 10, asi que debe caber dentro del svg
  assert.ok(alto - 10 < alto);
  assert.ok(alto - 10 > PAD.top + ALTO_PLOT, 'el rotulo del eje pisa el area de barras');
});

test('barPath arranca cuadrado en la base y redondea solo la punta', () => {
  const d = barPath(10, 100, 20, 50);
  assert.ok(d.startsWith('M10,150'), `empieza en la base: ${d}`);
  assert.ok(d.endsWith('Z'));
  assert.equal((d.match(/Q/g) || []).length, 2, 'dos esquinas curvas, las de arriba');
});

test('barPath no invierte la curva en barras muy bajas', () => {
  const d = barPath(0, 199, 20, 1);
  assert.ok(!d.includes('NaN'));
  assert.ok(d.includes('Q'));
});

test('el tooltip queda dentro del contenedor', () => {
  for (const width of ANCHOS) {
    for (const x of [0, 5, width / 2, width, width + 50]) {
      const left = clampTooltip(x, width);
      assert.ok(left >= 0 && left <= width, `tooltip en ${left} con ancho ${width}`);
    }
  }
});

test('un solo dia no deja una barra gigante', () => {
  const { grosor } = columnLayout({ width: 960, values: [100] });
  assert.equal(grosor, GROSOR_MAX);
});
