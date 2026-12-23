// Dueño, 23/12/2026: devolver el dinero de un pedido pagado que no se entregó. Lo que se escribe y lo que falta en la ventana.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { amountInput, bolivaresHelp, clientPaidText, isUndelivered, missingRefund, moneyBox, paidLineText, parseAmount, sameBolivares } from '../src/components/orders/undeliveredRefund.ts';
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
  const all = { bs_per_usd: 40, paid_bs: 800, paid_bs_usd: 20, bs_left_usd: 20 };
  assert.equal(sameBolivares(20, all), '800');
  assert.equal(sameBolivares(5, all), '200');
  assert.equal(sameBolivares(20, { ...all, bs_per_usd: null }), '');
  assert.equal(sameBolivares(null, all), '');
  assert.match(bolivaresHelp(20, all), /mismos bolívares/);
  // parte en dólares: $30 de los $50 fueron Bs 1.200
  const mixed = { bs_per_usd: 40, paid_bs: 1200, paid_bs_usd: 30, bs_left_usd: 30 };
  assert.equal(sameBolivares(50, mixed), '');
  assert.equal(sameBolivares(30, mixed), '1200');
  assert.equal(bolivaresHelp(50, mixed), 'Pagó Bs 1.200,00 por $30,00. Escribe cuántos le mandaste.');
  assert.equal(paidLineText({ usd: 20, bs: 9000, label: 'pago móvil' }), '$20,00 (Bs 9.000,00) por pago móvil');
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

test('el recuadro dice si falta devolverle, si falta revisar, cuánto se le devolvió o por qué se cerró', () => {
  const base = { paid: true, refunded_usd: 0, last_refund_on: null, debt: null, closed: null, blocked: null };
  assert.equal(moneyBox({ ...base, paid: false }), null);
  assert.equal(moneyBox({ ...base, debt: { kind: 'owed', usd: 20, doubt_usd: 0 } }).title, 'POR DEVOLVER: $20,00');
  const part = moneyBox({ ...base, refunded_usd: 5, last_refund_on: '2026-12-26', debt: { kind: 'owed', usd: 15, doubt_usd: 10 } }, 2026);
  assert.equal(part.title, 'POR DEVOLVER: $15,00');
  assert.deepEqual(part.lines.slice(1), ['Ya se le devolvieron $5,00 el 26/12.', 'Además dice que pagó $10,00: falta saber si llegó.']);
  assert.equal(moneyBox({ ...base, debt: { kind: 'check', usd: 20, doubt_usd: 0 } }).title, 'REVISA SI PAGÓ: $20,00');
  const done = moneyBox({ ...base, refunded_usd: 20, last_refund_on: '2026-12-26' }, 2026);
  assert.equal(done.title, 'DINERO DEVUELTO: $20,00 el 26/12');
  assert.equal(done.tone, 'green');
  assert.equal(moneyBox({ ...base, refunded_usd: 20, last_refund_on: '2026-12-26' }, 2027).title, 'DINERO DEVUELTO: $20,00 el 26/12/2026');
  const closed = moneyBox({ ...base, closed: { at: '2026-12-24', by: 'Ana', reason: 'El comprobante era falso' } }, 2026);
  assert.deepEqual([closed.title, closed.lines[0]], ['No hay más que devolver', 'Lo cerró Ana el 24/12: El comprobante era falso']);
  assert.deepEqual(moneyBox({ ...base, blocked: 'No hay dinero que devolver.' }).lines, ['No hay dinero que devolver.']);
});

test('el recuadro no se contradice si el cliente sí lo recibió, ni manda a buscar lo que ya se buscó', () => {
  const base = { paid: true, refunded_usd: 0, last_refund_on: null, debt: null, closed: null, blocked: 'x' };
  assert.equal(moneyBox({ ...base, sale: 'charged' }).title, 'El cliente sí lo recibió');
  const wait = moneyBox({ ...base, sale: 'undecided', refunded_usd: 5, last_refund_on: '2026-12-26' }, 2026);
  assert.deepEqual([wait.title, wait.tone, wait.lines[1]], ['El cliente dice que sí lo recibió', 'amber', 'Ya se le devolvieron $5,00 el 26/12.']);
  const lost = { kind: 'check', usd: 20, doubt_usd: 0, not_found: true };
  assert.match(moneyBox({ ...base, debt: lost }).lines[0], /^No apareció en el banco/);
  assert.match(clientPaidText(lost).title, /no apareció en el banco/);
});

test('el aviso al cancelar o rechazar', () => {
  assert.equal(clientPaidText(null), null);
  assert.equal(clientPaidText({ kind: 'owed', usd: 20, doubt_usd: 0 }).title, 'Este cliente ya pagó $20,00. Queda por devolver.');
  assert.match(clientPaidText({ kind: 'check', usd: 20, doubt_usd: 0 }).title, /nadie lo ha comprobado/);
});
