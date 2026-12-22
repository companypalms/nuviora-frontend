// Nunca «Agotado» (dueño, 22/12/2026), el panel: las casillas de «Puede mandar encomiendas» y lo que dice «Hoy sale en».
//   node --test "tests/*.test.js"   (con Node 23 o más nuevo, que lee .ts solo)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { courierFrom, formOf, offerToday, settingsChanged, settingsPayload, stockLines, TEXT_GROUPS, TEXT_LABELS, toggleCourierCity, withOrigin } from '../src/components/store-form/storeForm.ts';

const place = (name, units, min = 1) => ({ name, units, ok: units >= min });
const stock = (cities, couriers, x = {}) => ({ cities, courier: couriers[0] ?? null, couriers, sizes: false, never_sold_out: true, testing: false, ...x });
const texts = (s) => stockLines(s).map((l) => `${l.tone}: ${l.text}`);
const SAVED = { product_ids: [7], courier_origin_city_id: 1, courier_city_ids: [1, 2], never_sold_out: true, show_sold_out: true, stores: [] };

test('«Hoy sale en»: hay en todas', () => {
  assert.deepEqual(texts(stock([place('Aragua', 12), place('Carabobo', 7)], [place('Carabobo', 7)])), [
    'green: A domicilio: Aragua (12) y Carabobo (7).',
    'green: Resto del país: por encomienda, desde Carabobo (7).',
  ]);
});

test('«Hoy sale en»: donde no alcanza va por encomienda, y dice desde qué ciudades en el orden del servidor', () => {
  assert.deepEqual(texts(stock([place('Aragua', 0), place('Carabobo', 7), place('Zulia', 0)], [place('Capital', 3), place('Carabobo', 7), place('Lara', 9)])), [
    'green: A domicilio: Carabobo (7).',
    'amber: Por encomienda, pagada antes: Aragua y Zulia. Sale desde Capital (3); si ahí no alcanza, desde Lara (9) o Carabobo (7).',
    'green: Resto del país: también por encomienda, desde las mismas ciudades.',
  ]);
  // la de siempre no alcanza: la que tenga más
  assert.deepEqual(courierFrom(stock([], [place('Capital', 0), place('Carabobo', 7), place('Lara', 9)]), (c) => c.ok).map((c) => c.name), ['Lara', 'Carabobo']);
  // empate: la primera
  assert.deepEqual(courierFrom(stock([], [place('Capital', 0), place('Carabobo', 7), place('Lara', 7)]), (c) => c.ok).map((c) => c.name), ['Carabobo', 'Lara']);
});

test('«Hoy sale en»: no hay para mandar, o las encomiendas están apagadas', () => {
  assert.deepEqual(texts(stock([place('Aragua', 4), place('Zulia', 0)], [place('Capital', 0), place('Carabobo', 0)])), [
    'green: A domicilio: Aragua (4).',
    'amber: Sin stock: Zulia. Se pide igual a domicilio, solo al recibir, y entra a «Sin Stock».',
    'red: Resto del país: hoy está fuera. No hay para mandar por encomienda en Capital y Carabobo.',
  ]);
  assert.deepEqual(texts(stock([place('Zulia', 0)], [])), [
    'amber: Sin stock: Zulia. Se pide igual a domicilio, solo al recibir, y entra a «Sin Stock».',
    'gray: Resto del país: está fuera, porque las encomiendas están apagadas.',
  ]);
  // con la oferta más chica de 2, una sola unidad no alcanza (lo dice el servidor con ok)
  assert.match(texts(stock([place('Zulia', 1, 2)], [place('Capital', 5, 2)]))[0], /^amber: Por encomienda, pagada antes: Zulia/);
});

test('con el interruptor apagado o un servidor de antes, como antes', () => {
  const old = { cities: [place('Aragua', 50), place('Carabobo', 0)], courier: place('Aragua', 50) };
  const text = 'amber: Hoy sale en: Aragua (50). Sin stock: Carabobo (ahí pueden pedir por encomienda). Encomiendas: desde Aragua (50).';
  assert.deepEqual(texts(old), [text]);
  assert.deepEqual(texts({ ...old, couriers: [old.courier], never_sold_out: false, testing: false }), [text]);
  assert.deepEqual(texts({ cities: [place('Aragua', 0)], courier: place('Aragua', 0) }), ['red: Hoy no sale en el formulario: no hay stock en ninguna ciudad. Sin stock: Aragua. Encomiendas: no salen (sin stock en Aragua).']);
  assert.deepEqual(texts({ cities: [place('Aragua', 5)], courier: null }), ['green: Hoy sale en: Aragua (5).']);
});

test('«En testeo»: se pide igual en todas, y la encomienda sale de cualquiera de las marcadas', () => {
  const s = stock([place('Aragua', 0)], [place('Capital', 0), place('Carabobo', 7)], { never_sold_out: false, testing: true });
  assert.deepEqual(texts(s), ['amber: Hoy sale en: ninguna ciudad con delivery. Sin stock: Aragua (en testeo: ahí se pide igual, solo al recibir, y entra a «Sin Stock»). Encomiendas: desde Carabobo (7).']);
  assert.match(offerToday(s, 3).text, /^Hoy sale en todas tus ciudades y por encomienda \(en testeo/);
});

test('cada oferta, según sus unidades', () => {
  const s = stock([place('Aragua', 1), place('Carabobo', 3)], [place('Capital', 0), place('Carabobo', 3)]);
  assert.deepEqual(offerToday(s, 1), { tone: 'green', text: 'Hoy: a domicilio en todas tus ciudades · al resto del país, por encomienda' });
  assert.deepEqual(offerToday(s, 2), { tone: 'amber', text: 'Hoy: a domicilio en Carabobo · por encomienda en Aragua · al resto del país, por encomienda' });
  assert.deepEqual(offerToday(s, 4), { tone: 'red', text: 'Hoy: sin stock en Aragua y Carabobo (se pide igual y entra a «Sin Stock») · al resto del país no sale' });
  assert.equal(offerToday(stock([place('Aragua', 1)], []), 1).text, 'Hoy: a domicilio en todas tus ciudades');
  assert.equal(offerToday(stock([], []), 1).text, 'Hoy no sale en ninguna ciudad');
  // apagado, como antes
  assert.deepEqual(offerToday({ ...s, never_sold_out: false }, 2), { tone: 'amber', text: 'Hoy sale en Carabobo y por encomienda · no en Aragua' });
});

test('«Puede mandar encomiendas»: la de siempre no se desmarca; volver a marcar no deja nada sin guardar', () => {
  const form = formOf(SAVED);
  assert.equal(toggleCourierCity(form, 1, false), form);
  const more = toggleCourierCity(form, 3, true);
  assert.deepEqual(more.courier_city_ids, [1, 2, 3]);
  assert.equal(settingsChanged(more, SAVED), true);
  assert.equal(settingsChanged(toggleCourierCity(toggleCourierCity(more, 2, false), 2, true), { ...SAVED, courier_city_ids: [1, 2, 3] }), false);
  assert.deepEqual(settingsPayload(more, SAVED).courier_city_ids, [1, 2, 3]);
});

test('cambiar la de siempre: si nadie marcó otra, la de antes no se queda marcada; si las marcaste, siguen', () => {
  assert.deepEqual(withOrigin({ ...SAVED, courier_city_ids: [1] }, 2).courier_city_ids, [2]);
  assert.deepEqual(withOrigin(SAVED, 2).courier_city_ids, [2, 1]);
  assert.deepEqual(withOrigin(SAVED, 3).courier_city_ids, [3, 1, 2]);
  assert.deepEqual(withOrigin({ ...SAVED, courier_city_ids: [1] }, null).courier_city_ids, []);
  // un servidor de antes no las manda: no se inventan
  const old = { product_ids: [7], courier_origin_city_id: 1 };
  assert.deepEqual(withOrigin(old, 2), { product_ids: [7], courier_origin_city_id: 2 });
});

test('cada texto nuevo tiene su nombre y su grupo, una sola vez', () => {
  const all = TEXT_GROUPS.flatMap((g) => g.keys);
  for (const k of ['courier_city_notice', 'courier_changed_offer', 'courier_changed_size', 'courier_state_label', 'courier_state_placeholder', 'size_not_shipped', 'courier_gone', 'stock_changed', 'stock_retry', 'extra_gone', 'pay_seen']) {
    assert.ok(TEXT_LABELS[k], k);
    assert.equal(all.filter((x) => x === k).length, 1, k);
  }
});
