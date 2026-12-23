// El «Permiso de Shopify» (dueño, 23/12/2026), el panel: qué dice de cada dominio.
//   node --test "tests/*.test.js"   (con Node 23 o más nuevo, que lee .ts solo)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { permitDate, permitLandings, permitSeen, permitStatus, permitSteps, permitSummary } from '../src/components/store-form/shopifyPermit.ts';

const p = (x = {}) => ({ host: 'nuviora.shop', landings: 7, state: 'ok', expires_on: '2027-03-23', left: 90, seen: 'hoy a las 9:30 (hora de Venezuela)', ...x });

test('cada estado, con su palabra', () => {
  assert.deepEqual(permitStatus(p()), { tone: 'green', word: 'Puesto' });
  assert.deepEqual(permitStatus(p({ left: 7 })), { tone: 'amber', word: 'Por vencer' });
  assert.deepEqual(permitStatus(p({ state: 'untested' })), { tone: 'gray', word: 'Puesto, sin probar' });
  assert.deepEqual(permitStatus(p({ state: 'refused' })), { tone: 'amber', word: 'Shopify no lo acepta' });
  assert.deepEqual(permitStatus(p({ state: 'expired' })), { tone: 'amber', word: 'Venció' });
  assert.deepEqual(permitStatus(p({ state: 'none' })), { tone: 'amber', word: 'Falta' });
  assert.deepEqual(permitStatus(p({ state: 'none', landings: 0 })), { tone: 'gray', word: 'Sin permiso' });
});

test('hasta cuándo sirve y cómo le fue', () => {
  assert.equal(permitDate(p()), 'Vence el 23/03/2027 (en 90 días).');
  assert.equal(permitDate(p({ left: 1 })), 'Vence el 23/03/2027 (mañana).');
  assert.equal(permitDate(p({ left: 0 })), 'Vence el 23/03/2027 (hoy).');
  assert.equal(permitDate(p({ state: 'expired', left: -2 })), 'Venció el 23/03/2027.');
  assert.equal(permitDate(p({ state: 'none', expires_on: null, left: null })), '');
  assert.equal(permitSeen(p()), 'La última vez abrió: hoy a las 9:30 (hora de Venezuela).');
  assert.equal(permitSeen(p({ state: 'untested', seen: null })), '');
});

test('el resumen cuenta solo los dominios con anuncios', () => {
  const b = p({ host: 'meloon.store', landings: 2, state: 'none' });
  assert.equal(permitSummary([p(), b, p({ landings: 0, state: 'none' })]), 'Puesto en 1 de 2 dominios con anuncios');
  assert.equal(permitSummary([p(), p({ state: 'untested' })]), 'Puesto en tus 2 dominios con anuncios');
  assert.equal(permitSummary([b]), 'Puesto en 0 de 1 dominio con anuncios');
  assert.equal(permitSummary([]), 'No hay landings con anuncios encendidos');
  assert.deepEqual([0, 1, 7].map(permitLandings), ['Sin anuncios encendidos', '1 landing con anuncios', '7 landings con anuncios']);
  assert.match(permitSteps('www.x.shop')[1], /exactamente www\.x\.shop/);
});
