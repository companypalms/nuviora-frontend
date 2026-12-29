// 28/12/2026: los recordatorios y lo programado van con la hora de Venezuela, esté donde esté el aparato, y un recordatorio nuevo siempre suena.
//   node --test "tests/*.test.js"   (con Node 23 o más nuevo, que lee .ts solo)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isTodayVe, reminderStart, serverTime, veDateTime, veDay, veHint, veInput, veTime } from '../src/lib/serverTime.ts';
import { alertDue } from '../src/lib/alertDue.ts';
import { useNotificationStore } from '../src/store/notifications/NotificationStore.ts';

const ZONES = ['America/Caracas', 'Europe/Lisbon', 'Europe/Madrid', 'UTC', 'Asia/Tokyo'];
const at = (zone, check) => {
  const before = process.env.TZ;
  try { process.env.TZ = zone; return check(zone); } finally { if (before === undefined) delete process.env.TZ; else process.env.TZ = before; }
};
const inEvery = (check) => ZONES.forEach((zone) => at(zone, check));
const ve = (text) => Date.parse(`${text}-04:00`);
const MIN = 60 * 1000;
const HOUR = 60 * MIN;

test('los tres formatos que manda el servidor dan la misma hora de Venezuela en cualquier país', () => {
  const seen = new Set();
  inEvery((zone) => {
    for (const text of ['2026-12-28 15:00:00', '2026-12-28T15:00', '2026-12-28T19:00:00.000000Z']) {
      assert.equal(serverTime(text), ve('2026-12-28T15:00:00'), `${zone} ${text}`);
      seen.add(`${veTime(text)}|${veDay(text)}|${veDateTime(text)}|${veDateTime(text, true)}`);
    }
  });
  assert.equal(seen.size, 1);
  assert.match([...seen][0], /3:00|15:00/);
  assert.match([...seen][0], /2026/);
});

test('de noche en Venezuela, en Portugal ya es otro día: sigue siendo «hoy» en Venezuela', () => inEvery((zone) => {
  const now = ve('2026-12-28T20:30:00');
  assert.equal(isTodayVe('2026-12-28 22:00:00', now), true, zone);
  assert.equal(isTodayVe('2026-12-29T02:00:00Z', now), true, zone);
  assert.equal(isTodayVe('2026-12-29 09:00:00', now), false, zone);
}));

test('la ventana propone una hora después de la actual de Venezuela, o el recordatorio que no ha pasado', () => inEvery((zone) => {
  const now = ve('2026-12-28T10:00:20');
  assert.equal(reminderStart(null, now), '2026-12-28T11:00', zone);
  assert.equal(reminderStart(undefined, ve('2026-12-28T20:15:00')), '2026-12-28T21:15', zone);
  assert.equal(reminderStart(null, ve('2026-12-28T23:10:00')), '2026-12-29T00:10', zone);
  assert.equal(reminderStart('2026-12-28 15:00:00', now), '2026-12-28T15:00', zone);
  assert.equal(reminderStart('2026-12-28T15:00', now), '2026-12-28T15:00', zone);
  assert.equal(reminderStart('2026-12-28 09:00:00', now), '2026-12-28T11:00', zone);
  assert.equal(reminderStart('no es una fecha', now), '2026-12-28T11:00', zone);
  assert.equal(veInput(ve('2026-07-10T00:05:00')), '2026-07-10T00:05', zone);
}));

test('la ayuda dice la hora del aparato solo si es otra, y el día si cambia', () => {
  at('America/Caracas', () => assert.equal(veHint('2026-12-28T15:00'), 'Hora de Venezuela.'));
  inEvery(() => { assert.equal(veHint(''), 'Hora de Venezuela.'); });
  at('Europe/Lisbon', () => {
    assert.match(veHint('2026-12-28T15:00'), /^Hora de Venezuela\. En este aparato serán las 0?(7:00|19:00)[^/]*\.$/);
    assert.match(veHint('2026-07-10T15:00'), /(8:00|20:00)/); // en verano son 5 horas
    assert.match(veHint('2026-12-28T21:00'), /1:00.* del (29\/12|12\/29)\.$/);
  });
});

const T = ve('2026-12-28T15:00:00');

test('un aviso toca desde su hora y durante 24 horas', () => {
  for (const rung of [false, undefined]) {
    assert.equal(alertDue({ at: T, dismissedAt: 0, saved: false, rung }, T - 1), false);
    assert.equal(alertDue({ at: T, dismissedAt: 0, saved: false, rung }, T), true);
    assert.equal(alertDue({ at: T, dismissedAt: 0, saved: false, rung }, T + 24 * HOUR), false);
    assert.equal(alertDue({ at: NaN, dismissedAt: 0, saved: false, rung }, T), false);
  }
});

test('un recordatorio que no ha sonado suena aunque se acabe de cerrar otro aviso; uno del sistema descansa 2 horas, como antes', () => {
  for (const closed of [T - 55 * MIN, T + 10 * 1000]) {
    const now = T + 20 * 1000;
    assert.equal(alertDue({ at: T, dismissedAt: closed, saved: false, rung: false }, now), true);
    assert.equal(alertDue({ at: T, dismissedAt: closed, saved: false }, now), false);
    assert.equal(alertDue({ at: T, dismissedAt: closed, saved: false }, closed + 2 * HOUR + 1), true);
  }
});

test('el que ya sonó no se repite: ni mientras está en la campanita ni en las 2 horas después de cerrarlo', () => {
  assert.equal(alertDue({ at: T, dismissedAt: 0, saved: true, rung: true }, T + 20000), false);
  assert.equal(alertDue({ at: T, dismissedAt: T + MIN, saved: false, rung: true }, T + HOUR), false);
  assert.equal(alertDue({ at: T, dismissedAt: T + MIN, saved: false, rung: true }, T + MIN + 2 * HOUR + 1), true); // sigue avisando si nadie lo cambió
  assert.equal(alertDue({ at: T, dismissedAt: 0, saved: true }, T + 20000), false);
});

test('la campanita: el recordatorio nuevo ocupa el lugar del viejo y no borra los avisos del sistema del mismo pedido', () => {
  const { addNotification } = useNotificationStore.getState();
  const n = (message, extra = {}) => ({ id: Math.random(), orderId: 7, orderName: '#7', type: 'reminder', message, time: '', createdAt: 0, ...extra });
  addNotification(n('retrasada'));
  addNotification(n('retrasada otra vez'));
  addNotification(n('recordatorio 15:00', { reminderAt: T }));
  addNotification(n('recordatorio 16:00', { reminderAt: T + HOUR }));
  addNotification(n('de otro pedido', { orderId: 8, reminderAt: T }));
  const state = useNotificationStore.getState();
  assert.deepEqual(state.notifications.map((x) => x.message), ['de otro pedido', 'recordatorio 16:00', 'retrasada']);
  assert.deepEqual(state.rungReminders, { 7: T + HOUR, 8: T });
});
