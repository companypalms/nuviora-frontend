// Dueño, 23/12/2026: cuándo avisa «Guardar Pagos» que el pedido va a dejar de estar «Ya pagó».
//   node --test "tests/*.test.js"   (con Node 23 o más nuevo, que lee .ts solo)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { losesPrepaid, withPrepaidBox } from '../src/components/orders/payment_method/prepaidToCash.ts';
import { pagoMovilBlock } from '../src/lib/paymentAccount.ts';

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

test('28/12/2026: el aviso en vivo pone y quita «Falta el comprobante»', () => {
  const missing = withPrepaidBox({ prepaid: null }, { courier_shipment: 1, prepaid_at: null, payment_receipt_missing: true }).prepaid;
  assert.equal(missing.receipt_missing, true);
  assert.equal(missing.source, 'seller');
  const paid = withPrepaidBox({ prepaid: missing }, { prepaid_at: '2026-12-28 20:00:00', payment_receipt_missing: false }).prepaid;
  assert.deepEqual([paid.receipt_missing, paid.at], [false, '2026-12-28 20:00:00']);
  assert.equal(withPrepaidBox({ prepaid: missing }, { prepaid_at: null, payment_receipt_missing: false }).prepaid, null);
});

test('28/12/2026: el resumen de la agencia no dice «NO COBRAR» si falta el comprobante', () => {
  const text = (o) => pagoMovilBlock(o).text;
  assert.match(text({ prepaid: { at: null, state: 'registered', source: 'seller', receipt_missing: true }, courier_shipment: true }), /todavía no la mandes/);
  assert.match(text({ prepaid: { at: 'x', state: 'validating', source: 'form', receipt_missing: true } }), /antes de cobrar/);
  assert.match(text({ prepaid: { at: 'x', state: 'registered', source: 'seller', receipt_missing: false }, courier_shipment: true }), /NO COBRAR/);
});

test('el aviso en vivo pone al día el recuadro «NO COBRAR» de la ventana abierta', () => {
  const box = { source: 'form', state: 'validated' };
  assert.equal(withPrepaidBox({ prepaid: box }, { id: 1, prepaid_at: null }).prepaid, null);
  assert.equal(withPrepaidBox({ prepaid: null }, { id: 1, prepaid_at: '2026-12-23 05:00:00' }).prepaid.source, 'form');
  assert.equal('prepaid' in withPrepaidBox({ prepaid: box }, { id: 1, prepaid_at: '2026-12-23 05:00:00' }), false); // se queda el que tenía
  assert.equal(withPrepaidBox({ courier_shipment: true }, { prepaid_at: '2026-12-23 05:00:00' }).prepaid.source, 'seller'); // la cobró la vendedora
  assert.equal('prepaid' in withPrepaidBox({ prepaid: box }, { id: 1 }), false); // un aviso parcial no toca nada
});
