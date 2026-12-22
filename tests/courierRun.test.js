// La carrera de encomiendas (dueño, 22/12/2026), el panel: lo que se lee en el pedido, en «Lo que te deja este pedido» y en el cierre.
//   node --test "tests/*.test.js"   (con Node 23 o más nuevo, que lee .ts solo)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { closureRunText, runText, shareText, voidNote } from '../src/common/courierRun.ts';

const run = (ids, x = {}) => ({ number: 1, total_usd: 3, orders: ids.map((id) => ({ id, name: `#${id}` })), frozen: false, ...x });
const trip = (x = {}) => ({ id: 1, order_id: 104, agency_id: 5, trip_date: '2026-12-22', voided_at: null, courier_run: run([101, 102, 103, 104]), ...x });

test('su parte, con los otros pedidos del viaje', () => {
  assert.equal(runText(trip(), [trip()]), 'Su parte de la carrera de encomiendas: $3,00 entre 4 pedidos (#101, #102, #103 y este).');
  const two = trip({ courier_run: run([101, 104]) });
  assert.equal(runText(two, [two]), 'Su parte de la carrera de encomiendas: $3,00 entre 2 pedidos (#101 y este).');
});

test('sola, carga la carrera entera', () => {
  const alone = trip({ courier_run: run([104]) });
  assert.equal(runText(alone, [alone]), 'Carrera de encomiendas: va sola y carga los $3,00.');
});

test('la segunda salida del día no suma otra; si la primera se anuló, sí lleva su parte', () => {
  const second = trip({ id: 2 });
  assert.equal(runText(second, [trip(), second]), 'Va en la misma carrera de encomiendas de ese día: no suma otra.');
  for (const first of [trip({ voided_at: '2026-12-22 10:00:00' }), trip({ trip_date: '2026-12-21' }), trip({ agency_id: 6 }), trip({ courier_run: null }), trip({ courier_run: run([104], { number: 2 }) })]) {
    assert.match(runText(second, [first, second]), /^Su parte/);
  }
});

test('anulada, sin viaje o con un servidor sin actualizar: nada nuevo', () => {
  for (const x of [{ voided_at: '2026-12-22 10:00:00' }, { courier_run: null }, { courier_run: undefined }]) assert.equal(runText(trip(x), [trip(x)]), null);
  assert.equal(shareText(undefined), null);
  assert.equal(shareText([]), null);
  assert.equal(voidNote(false), 'Ya no se le pagará a la agencia.');
});

test('«Lo que te deja este pedido» y el cierre', () => {
  assert.equal(shareText([{ total: 3, orders: 4 }]), 'Su parte: $3,00 ÷ 4');
  assert.equal(shareText([{ total: 3, orders: 4 }, { total: 6, orders: 2 }]), 'Su parte: $3,00 ÷ 4 + $6,00 ÷ 2');
  assert.equal(shareText([{ total: 3, orders: 1 }]), null);
  assert.equal(closureRunText({ number: 1, total_usd: 3, orders: ['#1', '#2', '#3', '#4'] }), '4 pedidos, $3,00 por el viaje');
  assert.equal(closureRunText({ number: 1, total_usd: 3, orders: ['#1'] }), '1 pedido, $3,00 por el viaje');
  assert.equal(closureRunText({ number: 1, total_usd: 3, orders: [] }), 'Todas sus carreras se anularon; el viaje era de $3,00');
});
