// Dueño, 23/12/2026: cuándo avisa «Guardar Pagos» que el pedido va a dejar de estar «Ya pagó».
//   node --test "tests/*.test.js"   (con Node 23 o más nuevo, que lee .ts solo)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { losesPrepaid } from '../src/components/orders/payment_method/prepaidToCash.ts';

const form = { prepaid: { source: 'form' }, courier_shipment: false };
const pay = (...methods) => methods.map((method) => ({ method, amount: 10 }));

test('a domicilio y todo en billetes: avisa', () => {
  for (const p of [pay('DOLARES_EFECTIVO'), pay('BOLIVARES_EFECTIVO'), pay('EUROS_EFECTIVO'), pay('DOLARES_EFECTIVO', 'BOLIVARES_EFECTIVO')]) {
    assert.equal(losesPrepaid(form, p), true);
  }
});

test('con algo digital, sin pagos, encomienda, cobrado por la vendedora o sin «Ya pagó»: no avisa', () => {
  assert.equal(losesPrepaid(form, pay('PAGOMOVIL')), false);
  assert.equal(losesPrepaid(form, pay('PAGOMOVIL', 'DOLARES_EFECTIVO')), false);
  assert.equal(losesPrepaid(form, []), false);
  assert.equal(losesPrepaid({ ...form, courier_shipment: 1 }, pay('DOLARES_EFECTIVO')), false);
  assert.equal(losesPrepaid({ prepaid: { source: 'seller' } }, pay('DOLARES_EFECTIVO')), false);
  assert.equal(losesPrepaid({ prepaid: null }, pay('DOLARES_EFECTIVO')), false);
});
