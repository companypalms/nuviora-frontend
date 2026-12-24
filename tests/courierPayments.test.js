// «Pagado a MRW y Zoom» (dueño, 22/12/2026; FICHA-COSTOS-ENCOMIENDAS, paso 3), el panel: lo que se lee en la tarjeta y sus ventanas,
// de qué cuentas puede salir y el aviso de «Registrar gasto».
//   node --test "tests/*.test.js"   (con Node 23 o más nuevo, que lee .ts solo)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  adjustedText, amountFrom, apartText, autoSum, autoText, changedLines, choiceOf, dayText, expenseHint, groupState, guideText, guidesText, heldText, heldTitle, outText, payAccounts, payNotes, paymentsPeriod, pendingGuides, pendingNote, readingText, refreshText, sameGroup, splitHeld, startsAs, staysBecause,
} from '../src/common/courierPayments.ts';

const guide = (n, x = {}) => ({ order_id: n, order: `#${n}`, guide_number: '0012345', usd: 6.5, ves: 1300, source_label: 'Leído de la guía', counts: 'yes', same_guide_as: null, ...x });
const group = (x = {}) => ({ company: 'MRW', day: '2026-12-23', usd: 18, ves: 3600, ves_approx: [], not_delivered_usd: 0, guides: [guide(101), guide(102), guide(103)], ...x });
const changed = (x = {}) => ({ id: 7, company: 'MRW', day: '2026-12-21', account: 'Banesco', currency: 'VES', amount: 3600, amount_usd: 18, now_amount: 3800, now_usd: 19, review: [], ...x });

test('la fila: hoy o su día, y una guía o varias', () => {
  assert.equal(dayText('2026-12-23', '2026-12-23'), 'hoy');
  assert.equal(dayText('2026-12-05', '2026-12-23'), '5/12');
  assert.equal(guidesText(1), '1 guía');
  assert.equal(guidesText(3), '3 guías');
  assert.equal(sameGroup(group(), { company: 'MRW', day: '2026-12-23' }), true);
  assert.equal(sameGroup(group(), { company: 'Zoom', day: '2026-12-23' }), false);
  assert.equal(sameGroup(group(), { company: 'MRW', day: '2026-12-22' }), false);
});

test('«Ver los pagos» alcanza los de las guías de otro mes', () => {
  assert.deepEqual(paymentsPeriod('2026-12-23', '2026-12-23'), ['2026-11-01', '2026-12-23']);
  assert.deepEqual(paymentsPeriod('2026-12-23', '2027-01-02'), ['2026-12-01', '2027-01-02']); // el 1 o 2 de enero, las del 31/12
  assert.deepEqual(paymentsPeriod('2026-12-23', '2027-03-05'), ['2026-12-23', '2027-03-05']); // y un día más viejo que el mes pasado
});

test('puede salir de Bs, dólares o USDT, nunca de euros; sin la tasa de ese día, solo en dólares', () => {
  const accounts = ['VES', 'USD', 'USDT', 'EUR'].map((currency, id) => ({ id, currency }));
  assert.deepEqual(payAccounts(accounts, 3600).map((a) => a.currency), ['VES', 'USD', 'USDT']);
  assert.deepEqual(payAccounts(accounts, null).map((a) => a.currency), ['USD', 'USDT']);
});

test('lo que sale, en la moneda de la cuenta, y lo que se le confirma al servidor', () => {
  assert.deepEqual(outText(group(), 'VES'), { main: 'Salen Bs 3.600,00', aside: '(= $18,00)' });
  assert.deepEqual(outText(group({ ves_approx: ['#103'] }), 'VES'), { main: 'Salen ≈ Bs 3.600,00', aside: '(= $18,00)' });
  assert.deepEqual(outText(group({ ves_approx: ['#103'] }), 'USD'), { main: 'Salen $18,00', aside: '' });
  assert.deepEqual(outText(group(), 'USDT'), { main: 'Salen 18,00 USDT', aside: '' });
  assert.deepEqual(outText(group(), null), { main: 'Suman $18,00', aside: '' });
  assert.equal(amountFrom(group(), 'VES'), 3600);
  assert.equal(amountFrom(group(), 'USD'), 18);
  assert.equal(amountFrom(group(), 'USDT'), 18);
});

test('los avisos del pago, solo los que aplican', () => {
  assert.deepEqual(payNotes(group(), 'VES'), []);
  assert.deepEqual(payNotes(group({ not_delivered_usd: 6 }), 'USD'), ['$6,00 son de pedidos que no se entregaron: ya restan en la ganancia, igual que su carrera.']);
  const approx = group({ ves_approx: ['#103'] });
  assert.deepEqual(payNotes(approx, 'VES'), ['#103 está en dólares: sus bolívares son aproximados, a la Binance de ese día. Si salieron otros, corrige ese pedido en bolívares.']);
  assert.deepEqual(payNotes(approx, 'USD'), []);
  assert.deepEqual(payNotes(approx, null), []);
  assert.match(payNotes(group({ ves_approx: ['#101', '#102', '#103'] }), 'VES')[0], /^#101, #102 y #103 están en dólares: .* corrige esos pedidos en bolívares\.$/);
});

test('la misma guía en dos pedidos se avisa una sola vez, también si el otro ya se pagó', () => {
  const text = '#107 tiene la misma guía que #101. Revisa que no sea el mismo cobro.';
  assert.deepEqual(payNotes(group({ guides: [guide(107, { same_guide_as: '#101' }), guide(101, { same_guide_as: '#107' })] }), 'USD'), [text]);
  assert.deepEqual(payNotes(group({ guides: [guide(107, { same_guide_as: '#101' })] }), 'USD'), [text]);
});

test('cada guía de la lista plegada', () => {
  assert.equal(guideText(guide(101)), '#101 · guía 0012345 · $6,50');
  assert.equal(guideText(guide(101, { counts: 'later' })), '#101 · guía 0012345 · $6,50');
  assert.equal(guideText(guide(101, { counts: 'no' })), '#101 · guía 0012345 · $6,50 · no se entregó');
  assert.equal(guideText(guide(101, { guide_number: null })), '#101 · guía sin número · $6,50');
});

test('un pago que ya no coincide: la suma, o cada pedido por revisar', () => {
  assert.deepEqual(changedLines(changed()), [{ text: 'MRW · 21/12: salieron $18,00 y sus guías suman $19,00.', order_id: null, order: null }]);
  const review = [{ order_id: 101, order: '#101', text: 'La guía no muestra un precio que se pueda leer.', paid_usd: 6.5 }, { order_id: 102, order: '#102', text: 'No se sabe cuánto cobró: corrígelo en el pedido.', paid_usd: 5 }];
  assert.deepEqual(changedLines(changed({ review, now_usd: null, now_amount: null })), [
    { text: 'MRW · 21/12: revisa #101. La guía no muestra un precio que se pueda leer. Pagaste $6,50.', order_id: 101, order: '#101' },
    { text: 'MRW · 21/12: revisa #102. No se sabe cuánto cobró: corrígelo en el pedido. Pagaste $5,00.', order_id: 102, order: '#102' },
  ]);
});

test('«Actualizar la caja» dice lo que va a pasar', () => {
  assert.deepEqual(refreshText(changed()), { text: 'Saldrán Bs 3.800,00 de Banesco en vez de Bs 3.600,00.', ok: true });
  assert.deepEqual(refreshText(changed({ currency: 'USDT', amount: 18, now_amount: 19, account: 'Binance' })), { text: 'Saldrán 19,00 USDT de Binance en vez de 18,00 USDT.', ok: true });
  assert.deepEqual(refreshText(changed({ now_amount: null })), { text: 'Falta la tasa Binance de ese día.', ok: false });
  assert.deepEqual(refreshText(changed({ now_amount: 0, now_usd: 0 })), { text: 'Esas guías quedaron en $0: se anula el pago y Bs 3.600,00 vuelven a Banesco.', ok: true });
  assert.match(refreshText(changed({ account: null })).text, /de esa cuenta en vez/);
});

test('las detenidas: las que se están leyendo no son por revisar', () => {
  const held = [{ order_id: 105, order: '#105', company: 'MRW', day: '2026-12-23', reading: false, text: 'x' }, { order_id: 106, order: '#106', company: null, day: '2026-12-23', reading: true, text: 'y' }];
  assert.deepEqual(splitHeld(held), { review: [held[0]], reading: 1 });
  assert.equal(heldText(1), '1 guía por revisar: no está en la suma.');
  assert.equal(heldText(2), '2 guías por revisar: no están en la suma.');
  assert.equal(readingText(1), '1 guía se está leyendo.');
  assert.equal(readingText(2), '2 guías se están leyendo.');
  assert.equal(heldTitle(held[0]), '#105 · MRW · 23/12');
  assert.equal(heldTitle(held[1]), '#106 · sin empresa · 23/12');
});

test('«Registrar gasto»: el envío de un pedido, lo de traer una compra, o nada', () => {
  for (const c of ['MRW', 'zoom 23/12', 'Pago Zoom']) assert.match(expenseHint(c), /^¿Es el envío de un pedido\? .*«Pagado a MRW y Zoom»/, c);
  for (const c of ['Flete MRW de la compra', 'MRW mercancía', 'Zoom proveedor', 'Aduana', 'agente de carga', 'Nacionalización']) assert.match(expenseHint(c), /^¿Es de una compra\?/, c);
  for (const c of ['Zoomlion', 'Compra de bolsas', 'Curso', '']) assert.equal(expenseHint(c), undefined, c);
});

// Versión D: se registra solo
test('de qué cuenta sale lo de cada empresa', () => {
  assert.deepEqual(autoText(null), { text: 'lo registras tú', alert: false });
  assert.deepEqual(autoText({ id: 1, name: 'Banesco', currency: 'VES', problem: null }), { text: 'sale solo de Banesco, cada madrugada', alert: false });
  assert.deepEqual(autoText({ id: 1, name: 'Banesco', currency: 'VES', problem: 'La cuenta Banesco está inactiva: elige otra.' }), { text: 'La cuenta Banesco está inactiva: elige otra.', alert: true });
});

test('la fila dice si sale sola, si algo la frena o si falta registrarla', () => {
  const with_ = (...xs) => group({ guides: xs.map((x, i) => guide(i, x)) });
  const yes = { alone: true, why: null };
  const no = { alone: false, why: 'Se anuló su pago.' };
  const none = { alone: false, why: null };
  assert.deepEqual(groupState(with_(yes, yes), '2026-12-24'), { text: 'salen solas esta madrugada', alert: false });
  assert.equal(groupState(with_(yes), '2026-12-23').text, 'sale sola cuando termine el día');
  assert.deepEqual(groupState(with_({}), '2026-12-23'), { text: '', alert: false }); // un servidor de antes
  assert.deepEqual(groupState(with_(yes, no), '2026-12-24'), { text: '1 de 2 no sale sola: revísala', alert: true });
  assert.deepEqual(groupState(with_(no, no), '2026-12-23'), { text: 'no salen solas: revísalas', alert: true });
  assert.deepEqual(groupState(with_(none), '2026-12-23'), { text: '', alert: false });
  assert.deepEqual(groupState(with_(none), '2026-12-24'), { text: 'sin registrar', alert: true });
});

test('al elegir la cuenta: qué guías hay, cuáles no saldrían, qué se guarda y cuánto suma', () => {
  const doubt = 'Su guía 1 también está en el pedido #9: revisa que no sea el mismo cobro.';
  const plain = { why: null, doubt: null, skip: null };
  const d = {
    groups: [group({ day: '2026-12-24', guides: [guide(103, { ...plain, doubt }), guide(104, { ...plain, skip: 'Se anuló su pago.' })] }), group({ guides: [guide(101, plain)] }), group({ company: 'Zoom' })],
    apart: [{ company: 'MRW', day: '2026-12-23', order_id: 100, order: '#100', guide_number: '1', usd: 2, ves: null, doubt: null }],
    held: [{ order_id: 105, order: '#105', company: null, day: '2026-12-24', reading: false, text: 'x' }, { order_id: 107, order: '#107', company: null, day: '2026-12-24', reading: false, text: 'x', not_ours: true }, { order_id: 106, order: '#106', company: 'Zoom', day: '2026-12-24', reading: false, text: 'x' }],
  };
  const list = pendingGuides(d, 'MRW');
  assert.deepEqual(list.map((g) => [g.order_id, g.day, startsAs(g)]), [[100, '2026-12-23', 'apart'], [101, '2026-12-23', 'on'], [103, '2026-12-24', 'on'], [104, '2026-12-24', 'off'], [105, '2026-12-24', 'on']]);
  const bank = { currency: 'VES', opening: '2026-12-01' };
  assert.equal(staysBecause(list[0], bank), 'Falta la tasa Binance de ese día.');
  assert.equal(staysBecause(list[0], { ...bank, currency: 'USD' }), null);
  assert.equal(staysBecause(list[1], bank), null);
  assert.equal(staysBecause(list[1], { ...bank, opening: '2026-12-23' }), 'Ya está en el saldo inicial de esa cuenta.');
  assert.equal(staysBecause(list[2], bank), doubt); // también sin cuenta elegida todavía (why llega vacío)
  assert.equal(pendingNote(list[1], 'on', bank), null);
  assert.equal(pendingNote(list[4], 'on', bank), 'No sale sola todavía. Está por revisar.');
  assert.equal(pendingNote(list[3], 'off', bank), 'Se anuló su pago. Márcala solo si debe salir otra vez.');
  assert.equal(pendingNote(list[1], 'apart', bank), 'La pagaste aparte: no sale.');
  assert.deepEqual(choiceOf(list, startsAs), { order_ids: [100, 101, 103, 104, 105], apart_ids: [100], again_ids: [] }); // sin tocar nada, la anulada sigue anulada
  assert.deepEqual(choiceOf(list, () => 'on').again_ids, [104]);
  assert.deepEqual(choiceOf([list[3]], () => 'apart'), { order_ids: [104], apart_ids: [104], again_ids: [] });
  assert.equal(staysBecause({ ...list[4], held: 'reading' }, bank), 'Se está leyendo la guía.');
  assert.equal(autoSum([], 'VES'), 'Por ahora no sale nada: empieza con las próximas guías.');
  assert.equal(autoSum([list[1]], 'VES'), 'Van a salir Bs 1.300,00 por 1 guía.');
  assert.equal(autoSum([list[0], list[1]], 'USD'), 'Van a salir $8,50 por 2 guías.');
  assert.match(adjustedText('Banesco', '2026-12-23'), /a Banesco el 23\/12\. .*desmárcala\.$/);
  assert.match(apartText(1), /^1 guía la pagaste aparte/);
  assert.match(apartText(2), /^2 guías las pagaste aparte/);
});

test('un pago que se ajusta solo lo dice, y pocos bolívares se dicen en bolívares', () => {
  assert.deepEqual(refreshText(changed({ note: 'La cuenta Banesco está inactiva: actívala o anula el pago.' })), { text: 'La cuenta Banesco está inactiva: actívala o anula el pago.', ok: false });
  assert.equal(changedLines(changed({ alone: true }))[0].text, 'MRW · 21/12: salieron $18,00 y sus guías suman $19,00. Se ajusta sola esta madrugada.');
  assert.equal(changedLines(changed({ now_amount: 3600.5, now_usd: 18 }))[0].text, 'MRW · 21/12: salieron Bs 3.600,00 y sus guías suman Bs 3.600,50.');
});
