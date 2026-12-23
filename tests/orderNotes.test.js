// Fallas viejas 17/12, 1: qué notas salen en el «Historial» del pedido.
//   node --test "tests/*.test.js"   (con Node 23 o más nuevo, que lee .ts solo)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isTeamNote } from '../src/components/orders/orderNotes.ts';

const user = { id: 1 };
const shown = (message) => isTeamNote({ message, user });

test('la duda del chat se ve aunque la pregunta o el producto digan «automático»', () => {
  for (const [product, question] of [['Solo Brillo®', '¿Sirve para baño?'], ['Solo Brillo®', '¿El apagado es automático?'], ['Solo Brillo®', '¿Es AUTOMÁTICO: o manual?'], ['Dispensador Automático', '¿Trae pilas?']]) {
    assert.equal(shown(`💬 El cliente preguntó en el chat de la página de ${product}: «${question}». El chat no supo responderle y le dijo que le escribimos por WhatsApp: le escribe la vendedora del pedido.`), true, question);
  }
});

test('la nota de una persona que dice «automático» también se ve', () => {
  assert.equal(shown('Quiere el modelo automático'), true);
});

test('los avisos del sistema siguen escondidos', () => {
  for (const m of ["🚨 AUTOMÁTICO: La orden pasó a 'Sin Stock' por falta de existencias en bodega.", '✅ AUTOMÁTICO: Stock recuperado.', '🚫 AUTOMÁTICO: cancelado por falta de stock', '💬 AUTOMÁTICO: el cliente preguntó en el chat',
    '➕ Producto agregado: Faja (x1).', '🗑️ Producto eliminado: Faja (x1).', '✅ Comprobante de vuelto subido por administración.']) assert.equal(shown(m), false, m);
  assert.equal(isTeamNote({ message: 'Sin usuario', user: null }), false);
});
