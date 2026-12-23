// Dueño, 23/12/2026: una encomienda se paga solo con dinero digital.
//   node --test "tests/*.test.js"   (con Node 23 o más nuevo, que lee .ts solo)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { badForCourier, methodOptions } from '../src/components/orders/payment_method/courierMethods.ts';

const all = ['DOLARES_EFECTIVO', 'BOLIVARES_EFECTIVO', 'EUROS_EFECTIVO', 'PAGOMOVIL', 'TRANSFERENCIA_BANCARIA_BOLIVARES', 'ZINLI', 'ZELLE', 'BINANCE', 'PAYPAL'].map((value) => ({ value }));
const values = (list) => list.map((o) => o.value);

test('en una encomienda solo salen los digitales activos; a domicilio, todos', () => {
  assert.deepEqual(values(methodOptions(all, true, '')), ['PAGOMOVIL', 'TRANSFERENCIA_BANCARIA_BOLIVARES', 'ZINLI', 'BINANCE', 'PAYPAL']);
  assert.equal(methodOptions(all, false, '').length, 9);
  assert.equal(methodOptions(all, false, '').some((o) => o.disabled), false);
});

test('una encomienda vieja en efectivo muestra su método apagado, para cambiarlo', () => {
  const old = methodOptions(all, true, 'DOLARES_EFECTIVO').find((o) => o.value === 'DOLARES_EFECTIVO');
  assert.equal(old.disabled, true);
});

test('qué pagos no valen', () => {
  assert.equal(badForCourier([{ method: 'PAGOMOVIL' }, { method: 'EUROS_EFECTIVO' }]), true);
  assert.equal(badForCourier([{ method: 'ZELLE' }]), true);
  assert.equal(badForCourier([{ method: 'BINANCE' }, { method: '' }]), false);
  assert.equal(badForCourier(null), false);
});
