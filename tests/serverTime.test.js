// 28/12/2026: el reloj de los pedidos usa la hora de Venezuela, esté donde esté el aparato (en Portugal sumaba 4 horas de atraso).
//   node --test "tests/*.test.js"   (con Node 23 o más nuevo, que lee .ts solo)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { serverTime } from '../src/lib/serverTime.ts';

const ZONES = ['America/Caracas', 'Europe/Lisbon', 'Europe/Madrid', 'UTC', 'Asia/Tokyo'];
const inEvery = (check) => {
  const before = process.env.TZ;
  try { for (const zone of ZONES) { process.env.TZ = zone; check(zone); } } finally { if (before === undefined) delete process.env.TZ; else process.env.TZ = before; }
};

test('el caso real: llegó a la agencia a las 15:07:35 y a las 16:10:05 lleva 17:30 de atraso en cualquier país', () => {
  let localReadings = new Set();
  inEvery((zone) => {
    const late = (Date.parse('2026-12-28T16:10:05-04:00') - serverTime('2026-12-28 15:07:35')) / 1000 - 45 * 60;
    assert.equal(late, 17 * 60 + 30, zone);
    localReadings.add(new Date('2026-12-28T15:07:35').getTime()); // como se leía antes
  });
  assert.ok(localReadings.size > 1, 'la prueba sí cambia de zona');
});

test('en verano (Portugal y España adelantan una hora) también', () => inEvery((zone) => assert.equal(serverTime('2026-07-10 09:00:00'), Date.UTC(2026, 6, 10, 13), zone)));

test('las que ya traen su zona se leen tal cual', () => inEvery((zone) => {
  const at = Date.UTC(2026, 11, 28, 19, 7, 35);
  for (const text of ['2026-12-28T19:07:35.000000Z', '2026-12-28T19:07:35Z', '2026-12-28T15:07:35-04:00', '2026-12-28 20:07:35+0100']) assert.equal(serverTime(text), at, `${zone} ${text}`);
}));

test('sin segundos y solo el día, en hora de Venezuela', () => inEvery((zone) => {
  assert.equal(serverTime('2026-12-28 15:07'), Date.UTC(2026, 11, 28, 19, 7), zone);
  assert.equal(serverTime('2026-12-28'), Date.UTC(2026, 11, 28, 4), zone);
}));
