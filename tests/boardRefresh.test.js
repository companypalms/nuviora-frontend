// 30/12/2026: el tablero de «Órdenes» se pone al día solo sin perder lo bajado ni pisar lo que llegó mientras viajaba la respuesta.
//   node --test "tests/*.test.js"   (con Node 23 o más nuevo, que lee .ts solo)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyOrder, boardQuery, EVERY, extendedColumns, longerColumn, refreshDue, refreshedColumns, retryDelay } from '../src/store/orders/boardRefresh.ts';

const at = (min) => new Date(Date.UTC(2026, 11, 30, 14, min)).toISOString();
const card = (id, status, min = 0, more = {}) => ({ id, status: { description: status }, updated_at: at(min), ...more });
const col = (id, items, more = {}) => ({ id, items, cursor: null, hasMore: false, isLoading: false, total: items.length, error: null, errorMore: false, ...more });
const answer = (items, more = {}) => ({ items, total: items.length, next_cursor: null, ...more });
const ids = (column) => column.items.map((c) => c.id);
let next = 1000;
const many = (n, status) => Array.from({ length: n }, (_, i) => card(next++, status, 59 - (i % 60)));

test('lo que cambió en el corte pasa a su columna, lo que ya no viene sale y los números son los del servidor', () => {
  const before = { A: col('A', [card(1, 'A'), card(2, 'A'), card(3, 'A')], { total: 55 }), B: col('B', []) };
  const after = refreshedColumns(before, { A: answer([card(2, 'A')], { total: 40, next_cursor: 'x|2' }), B: answer([card(1, 'B', 5)]) }, []);
  assert.deepEqual([ids(after.A), ids(after.B)], [[2], [1]]);
  assert.deepEqual([after.A.total, after.A.cursor, after.A.hasMore, after.B.hasMore], [40, 'x|2', true, false]);
});

test('una columna que no viene en la respuesta queda vacía, no con lo viejo', () => {
  const after = refreshedColumns({ A: col('A', [card(1, 'A')], { error: 'x' }) }, {}, []);
  assert.deepEqual([after.A.items, after.A.total, after.A.hasMore, after.A.error], [[], 0, false, null]);
});

test('donde se bajó se piden las que ya tenía, de 15 a 100; una que creció sola, no', () => {
  const columns = {
    A: col('A', many(60, 'A'), { extended: true }), B: col('B', many(18, 'B')),
    C: col('C', many(140, 'C'), { extended: true }), D: col('D', many(9, 'D'), { extended: true }),
  };
  assert.deepEqual(extendedColumns(columns), [{ status: 'A', perPage: 60 }, { status: 'C', perPage: 100 }]);
  const after = refreshedColumns(columns, { A: answer(many(60, 'A'), { total: 80, has_more: true, next_cursor: 'c' }), B: answer(many(15, 'B'), { total: 18 }) }, []);
  assert.deepEqual([after.A.items.length, after.A.hasMore, after.A.cursor, after.A.extended, after.B.items.length, after.B.hasMore], [60, true, 'c', true, 15, true]);
});

test('un cambio que llegó mientras viajaba la respuesta gana; uno más viejo que ella, no', () => {
  const got = { A: answer([card(1, 'A', 10), card(2, 'A', 10)]), B: answer([]) };
  const after = refreshedColumns({}, got, [{ kind: 'order', order: card(1, 'B', 11) }, { kind: 'order', order: card(2, 'B', 9) }]);
  assert.deepEqual([ids(after.A), ids(after.B), after.A.total, after.B.total], [[2], [1], 1, 1]);
});

test('un pedido que salió del tablero mientras viajaba la respuesta no vuelve', () => {
  const after = refreshedColumns({}, { A: answer([card(1, 'A'), card(2, 'A')]) }, [{ kind: 'remove', orderId: 1 }]);
  assert.deepEqual([ids(after.A), after.A.total], [[2], 1]);
});

test('el contador de WhatsApp no baja por un aviso, pero sí al leer', () => {
  const got = () => ({ A: answer([card(1, 'A', 0, { whatsapp_unread_count: 3 })]) });
  const count = (n) => refreshedColumns({}, got(), [{ kind: 'order', order: { id: 1, whatsapp_unread_count: n } }]).A.items[0].whatsapp_unread_count;
  assert.deepEqual([count(1), count(4), count(0)], [3, 4, 0]);
});

test('la tarjeta conserva historial, teléfono del pago y tasas de la respuesta cuando un aviso se repite encima', () => {
  const full = card(1, 'A', 1, { client_history: { n: 2 }, binance_rate: 9, payments: [{ id: 7, payer_phone: '+584240000000' }] });
  const live = card(1, 'A', 2, { payments: [{ id: 7 }] });
  const c = refreshedColumns({}, { A: answer([full]) }, [{ kind: 'order', order: live }]).A.items[0];
  assert.deepEqual([c.client_history, c.binance_rate, c.payments[0].payer_phone, c.updated_at], [{ n: 2 }, 9, '+584240000000', at(2)]);
  const moved = refreshedColumns({}, { A: answer([full]), B: answer([]) }, [{ kind: 'order', order: card(1, 'B', 2) }]).B.items[0];
  assert.deepEqual(moved.client_history, { n: 2 });
});

test('el historial pedido aparte se queda si la respuesta no lo traía', () => {
  const after = refreshedColumns({}, { A: answer([]) }, [{ kind: 'order', order: card(5, 'A', 3) }, { kind: 'history', orderId: 5, history: { n: 1 } }]);
  assert.deepEqual(after.A.items[0].client_history, { n: 1 });
});

test('si se movió entre una petición y la otra no sale dos veces: queda en la más nueva', () => {
  const after = refreshedColumns({}, { A: answer([card(1, 'A', 1)]), B: answer([card(1, 'B', 2)]) }, []);
  assert.deepEqual([ids(after.A), after.A.total, ids(after.B)], [[], 0, [1]]);
});

test('«Programado para otro dia» puede traer pedidos de otro estado: no se tocan', () => {
  const after = refreshedColumns({}, { A: answer([card(1, 'A', 1)]), 'Programado para otro dia': answer([card(1, 'A', 1)]) }, []);
  assert.deepEqual([ids(after.A), ids(after['Programado para otro dia'])], [[1], [1]]);
});

test('«Programado para otro dia», si se bajó en ella, suma en vez de reemplazar', () => {
  const X = 'Programado para otro dia';
  const first = answer([card(1, 'A', 9), card(2, X, 8)], { total: 22 });
  const page = answer([card(2, X, 8), card(3, X, 7)], { total: 14, has_more: false, next_cursor: 'z' });
  const got = longerColumn(X, first, page);
  assert.deepEqual([ids(got), got.total, got.next_cursor, got.has_more], [[1, 2, 3], 22, 'z', false]);
  assert.equal(longerColumn('A', first, page), page);
});

test('no cambia los objetos que recibe', () => {
  const before = { A: col('A', [card(1, 'A')]) };
  const copy = structuredClone(before);
  applyOrder(before, card(1, 'B', 3));
  refreshedColumns(before, { A: answer([]) }, [{ kind: 'order', order: card(1, 'A', 3) }]);
  assert.deepEqual(before, copy);
});

const clock = (more) => ({ now: 1_000_000, visible: true, searching: false, lastGood: 1_000_000 - 5_000, every: EVERY, reconnectAt: null, returned: false, notBefore: 0, ...more });
test('cuándo toca', () => {
  const due = (more) => refreshDue(clock(more));
  assert.equal(due({}), false, 'recién cargado');
  assert.equal(due({ lastGood: 1_000_000 - EVERY }), true, 'el respaldo');
  assert.equal(due({ lastGood: 1_000_000 - EVERY, searching: true }), false, 'con una búsqueda no corre el respaldo');
  assert.equal(due({ reconnectAt: 1_000_001 }), false, 'todavía no');
  assert.equal(due({ reconnectAt: 1_000_000 }), true, 'volvió la conexión, aunque acabe de cargar');
  assert.equal(due({ reconnectAt: 1, searching: true }), true);
  assert.equal(due({ returned: true }), true);
  assert.equal(due({ reconnectAt: 1, returned: true, lastGood: 0, visible: false }), false, 'oculta: espera');
  assert.equal(due({ reconnectAt: 1, notBefore: 1_000_001 }), false, 'tras un fallo espera');
});

test('los reintentos se espacian hasta 2 minutos', () => {
  assert.deepEqual([1, 2, 3, 4, 5, 20].map(retryDelay), [10_000, 20_000, 40_000, 80_000, EVERY, EVERY]);
});

test('los filtros viajan como siempre', () => {
  const none = { city_id: '', agency_id: '', seller_id: '', date_from: '', date_to: '', scope: '' };
  assert.equal(boardQuery(none, ''), '');
  assert.equal(boardQuery({ ...none, city_id: '3', scope: 'group' }, 'ana b'), 'city_id=3&scope=group&search=ana+b');
});
