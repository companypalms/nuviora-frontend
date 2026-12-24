// Los avisos antes de aprobar un cierre (versión C, 23/12/2026).
import test from 'node:test';
import assert from 'node:assert/strict';
import { agencyNotes, manualNotes } from '../src/common/closureApprove.ts';

const w = (voided, unlinked) => ({ voided: { count: voided[0], amount: voided[1] }, unlinked: { count: unlinked[0], amount: unlinked[1] } });

test('lo de la agencia: avisa de las anuladas que paga', () => {
  assert.deepEqual(agencyNotes(undefined), []); // un servidor sin actualizar
  assert.deepEqual(agencyNotes(w([0, 0], [2, 5])), []);
  assert.deepEqual(agencyNotes(w([1, 3], [0, 0])), ['Incluye 1 carrera anulada por $3,00. Si no la quieres pagar, resuélvela antes en la lista.']);
  assert.deepEqual(agencyNotes(w([2, 6], [0, 0])), ['Incluye 2 carreras anuladas por $6,00. Si no las quieres pagar, resuélvelas antes en la lista.']);
});

test('otro monto: qué pasa con la ganancia, las filas sin pedido y lo que no cobró la agencia', () => {
  assert.equal(manualNotes(undefined, undefined).length, 1);
  assert.deepEqual(manualNotes(w([0, 0], [1, 5]), 1).slice(1), [
    'Hay 1 fila sin pedido por $5,00: lo que pagues se reparte entre los demás.',
    'Hay 1 carrera que la agencia no cobró: sigue contando en la ganancia con el costo que calcula el sistema, aparte de este monto.',
  ]);
  assert.match(manualNotes(w([0, 0], [3, -2]), 4).slice(1).join(' '), /3 filas sin pedido por −\$2,00.*4 carreras que la agencia no cobró: siguen/);
});
