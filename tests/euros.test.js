// Dueño, 16 y 23/12/2026: lo pagado en «Euros efectivo» se dice en euros, €1 por cada $1 del pedido.
//   node --test "tests/*.test.js"
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { euros, isEuros } from '../src/lib/money.ts';

test('los euros se escriben como en el resto del panel', () => {
  assert.equal(euros(40), '€40,00');
  assert.equal(euros('1234.5'), '€1.234,50');
  assert.equal(euros(-10), '−€10,00');
  assert.equal(euros('no es un número'), '—');
});

test('solo «Euros efectivo» va en euros', () => {
  assert.equal(isEuros('EUROS_EFECTIVO'), true);
  for (const m of ['DOLARES_EFECTIVO', 'BOLIVARES_EFECTIVO', 'PAGOMOVIL', '', null, undefined]) assert.equal(isEuros(m), false);
});
