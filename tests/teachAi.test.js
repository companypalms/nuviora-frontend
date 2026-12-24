// «Enséñale a la IA» (24/12/2026): cuántos videos de una entrega tienen algo que la IA dijo y nadie contestó.
//   node --test "tests/*.test.js"   (con Node 23 o más nuevo, que lee .ts solo)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { unanswered } from '../src/components/meta-ads/editorShared.ts';

const purpose = (ask, answer = null) => ({ ask, answer });
const trial = (...verdicts) => ({ alerts: verdicts.map((verdict) => ({ verdict })) });

test('cuenta el video una sola vez, aunque le falten varias respuestas', () => {
  assert.equal(unanswered([{ purpose: purpose(true), trial: trial(null, null) }, { purpose: purpose(true) }]), 2);
});

test('lo contestado, lo que no se pregunta y lo que la IA no miró no cuentan', () => {
  assert.equal(unanswered([{ purpose: purpose(true, 'hit'), trial: trial('ai_wrong') }, { purpose: purpose(false) }, { purpose: null, trial: null }, {}]), 0);
});

test('si contestó lo primero pero le falta un aviso, todavía cuenta', () => {
  assert.equal(unanswered([{ purpose: purpose(true, 'wrong'), trial: trial('hit', null) }]), 1);
});
