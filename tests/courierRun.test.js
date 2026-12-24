// La carrera de encomiendas (dueño, 22/12/2026), el panel: lo que se lee en el pedido, en «Lo que te deja este pedido» y en el cierre.
//   node --test "tests/*.test.js"   (con Node 23 o más nuevo, que lee .ts solo)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { closureRunText, moveError, runOptions, runText, shareText, voidNote } from '../src/common/courierRun.ts';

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
  assert.equal(voidNote(false), 'Ya no se le paga a la agencia, salvo que ya la haya cobrado: eso se decide en el cierre de esa semana.');
});

test('«Lo que te deja este pedido» y el cierre', () => {
  assert.equal(shareText([{ total: 3, orders: 4 }]), 'Su parte: $3,00 ÷ 4');
  assert.equal(shareText([{ total: 3, orders: 4 }, { total: 6, orders: 2 }]), 'Su parte: $3,00 ÷ 4 + $6,00 ÷ 2');
  assert.equal(shareText([{ total: 3, orders: 1 }]), null);
  assert.equal(closureRunText({ number: 1, total_usd: 3, orders: ['#1', '#2', '#3', '#4'] }), '4 pedidos, $3,00 por el viaje');
  assert.equal(closureRunText({ number: 1, total_usd: 3, orders: ['#1'] }), '1 pedido, $3,00 por el viaje');
  assert.equal(closureRunText({ number: 1, total_usd: 3, orders: [] }), 'Todas sus carreras se anularon; el viaje era de $3,00');
});

const HOY = '2026-12-22';
const admin = (ids, others = [], x = {}) => trip({ order_name: '#104', courier_run: run(ids, { others, ...x }) });

test('«Salió en otro viaje»: el de ahora y uno nuevo, con lo que pasa', () => {
  const t = admin([101, 102, 104]);
  assert.deepEqual(runOptions(t, [t], HOY), [
    { key: '1', run: 1, label: 'Viaje 1, con #101 y #102', current: true, note: null },
    { key: 'nuevo', run: null, label: 'En otro viaje, sola', current: false,
      note: 'Se cuenta otra carrera de $3,00 y se reparte de nuevo entre las demás. Si la anulas y sale otra vez hoy, vuelve al viaje del día.' },
  ]);
  assert.equal(runOptions(t, [t], '2026-12-23')[1].note, 'Se cuenta otra carrera de $3,00 y se reparte de nuevo entre las demás.');
});

test('separada, puede volver al viaje 1; y con otras, a cualquiera, en orden', () => {
  const sola = admin([104], [{ number: 1, orders: ['#101', '#102', '#103'] }], { number: 2 });
  assert.deepEqual(runOptions(sola, [sola], HOY).map((o) => [o.run, o.label, o.current]), [[1, 'Viaje 1, con #101, #102 y #103', false], [2, 'Viaje 2, sola', true]]);
  assert.equal(runOptions(sola, [sola], HOY)[0].note, 'Deja de contar como otra carrera: el viaje 1 se reparte de nuevo, también con ella.');
  const dos = admin([103, 104], [{ number: 1, orders: ['#101'] }, { number: 3, orders: ['#102'] }], { number: 2 });
  assert.deepEqual(runOptions(dos, [dos], HOY).map((o) => o.run), [1, 2, 3, null]);
  assert.equal(runOptions(dos, [dos], HOY)[0].note, 'Los dos viajes se reparten de nuevo entre sus pedidos.');
});

test('la segunda salida del mismo pedido se puede separar y devolver', () => {
  const first = admin([104]);
  const second = { ...first, id: 2 };
  assert.deepEqual(runOptions(second, [first, second], HOY).map((o) => o.label), ['Viaje 1, con este mismo pedido', 'En otro viaje, sola']);
  // sin otras encomiendas en el viaje no hay «las demás»: las dos carreras son de este pedido
  assert.equal(runOptions(second, [first, second], '2026-12-23')[1].note, 'Se cuenta otra carrera de $3,00: este pedido carga las dos.');
  const apart = { ...admin([104], [{ number: 1, orders: ['#104'] }], { number: 2 }), id: 2 };
  assert.deepEqual(runOptions(apart, [first, apart], HOY).map((o) => o.label), ['Viaje 1, con este mismo pedido', 'Viaje 2, sola']);
});

test('si falla, solo dice «No se cambió» cuando es seguro', () => {
  assert.equal(moveError(true, 422, 'Ya va sola.'), 'No se cambió. Ya va sola.');
  assert.equal(moveError(true, 404, 'No query results for model'), 'No se cambió. Recarga la página y vuelve a intentar.');
  assert.match(moveError(true, 500, 'Server Error'), /^El servidor falló y no sabemos si se cambió\./);
  assert.match(moveError(true, 200), /no sabemos si se cambió/); // llegó cortada
  assert.match(moveError(false, 500), /^No llegó la respuesta del servidor y no sabemos si se cambió\./);
});

test('una encomienda sin viaje se suma a uno de ese día o cuenta aparte', () => {
  const t = trip({ courier_run: null, courier_others: [{ number: 1, orders: ['#101'] }] });
  assert.deepEqual(runOptions(t, [t], HOY).map((o) => [o.run, o.current]), [[1, false], [null, false]]);
});

test('sin nada que elegir, no hay botón: sola, congelada, anulada, sin ser Admin o con un servidor sin actualizar', () => {
  const others = [{ number: 2, orders: ['#101'] }];
  for (const t of [admin([104]), admin([101, 104], others, { frozen: true }), { ...admin([101, 104], others), voided_at: '2026-12-22 10:00:00' }, trip(),
    trip({ courier_run: null }), trip({ courier_run: null, courier_others: [] })]) {
    assert.deepEqual(runOptions(t, [t], HOY), []);
  }
});
