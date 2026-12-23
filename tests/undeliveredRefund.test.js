// Dueño, 23/12/2026: devolver el dinero de un pedido pagado que no se entregó. Lo que se escribe y lo que falta en la ventana.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { amountInput, isUndelivered, missingRefund, parseAmount, sameBolivares } from '../src/components/orders/undeliveredRefund.ts';
import { pagoMovilBlock } from '../src/lib/paymentAccount.ts';

test('los montos como se escriben aquí', () => {
  for (const [text, value] of [['1.234,50', 1234.5], ['1234,5', 1234.5], ['1234.50', 1234.5], ['20', 20], ['20.5', 20.5], ['9.045', 9045], ['9.045.000', 9045000]]) {
    assert.equal(parseAmount(text), value, text);
  }
  for (const text of ['', '0', 'abc', '-5', '12a']) assert.equal(parseAmount(text), null, text);
  assert.equal(amountInput(1234.5), '1234,5');
  assert.equal(parseAmount(amountInput(9045)), 9045);
});

test('los mismos bolívares que pagó', () => {
  assert.equal(sameBolivares(20, 40), '800');
  assert.equal(sameBolivares(5, 40), '200');
  assert.equal(sameBolivares(20, null), '');
  assert.equal(sameBolivares(null, 40), '');
});

test('lo que falta para anotarla', () => {
  const ok = { usd: 20, remaining: 20, method: 'Pago móvil', needsBs: true, bs: 800, date: '2026-12-23', today: '2026-12-23', hasPhoto: true, mustAccept: false, accepted: false };
  assert.equal(missingRefund(ok), null);
  assert.match(missingRefund({ ...ok, usd: 21 }), /No puede pasar/);
  assert.match(missingRefund({ ...ok, bs: null }), /bolívares/);
  assert.match(missingRefund({ ...ok, hasPhoto: false }), /foto/);
  assert.equal(missingRefund({ ...ok, method: 'Efectivo', needsBs: false, bs: null, hasPhoto: false }), null);
  assert.match(missingRefund({ ...ok, date: '2026-12-24' }), /futura/);
  assert.match(missingRefund({ ...ok, mustAccept: true }), /no está en la caja/);
  assert.equal(missingRefund({ ...ok, mustAccept: true, accepted: true }), null);
});

test('un pedido que no se entregó no dice «NO COBRAR» en la plantilla del motorizado', () => {
  const prepaid = { at: '2026-12-23', state: 'validated', source: 'form' };
  assert.equal(pagoMovilBlock({ prepaid, status: { description: 'Cancelado' } }).text, '');
  assert.match(pagoMovilBlock({ prepaid, status: { description: 'En ruta' } }).text, /NO COBRAR/);
  assert.deepEqual(['Cancelado', 'Rechazado', 'Entregado', undefined].map(isUndelivered), [true, true, false, false]);
});
