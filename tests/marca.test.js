// El estilo «Profesional» del formulario (dueño, 22/12/2026), el panel: qué textos se editan con cada estilo, cuáles son propios, cuáles
// salen (la misma cuenta del servidor, StorefrontRules::ownTexts y texts) y la vista previa.
//   node --test "tests/*.test.js"   (con Node 23 o más nuevo, que lee .ts solo)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { designChanges, finalTexts, ownTexts, previewCss, previewDesign, previewDoc, shownTexts, TEXT_GROUPS, TEXT_LABELS } from '../src/components/store-form/storeForm.ts';

const RULES = {
  texts: { title: 'PIDE 👇', button: 'CONFIRMAR PEDIDO', footnote: '* Te atendemos', pay_total: 'Total a pagar', pro_title: 'Completa tu pedido', pro_button: 'Confirmar mi pedido',
    pro_support: 'Te atendemos por WhatsApp', pro_sub: 'Delivery gratis.', pro_guarantee: '' },
  text_from: { pro_button: 'button', pro_support: 'footnote' }, text_optional: ['pro_sub', 'pro_guarantee', 'pro_support'],
};
const COLORS = { text: '#14263D', background: '#FFFFFF', button: '#004A97', title: '#004A97', border: '#D9E1EA', field_icon_bg: '#E5E5E5', badge: '#2EA44F', badge_text: '#FFFFFF' };
const D = { style: 'classic', texts: {}, colors: {}, font: null, radius: null, custom_css: null };

test('qué textos se ven: los pro_* solo con «Profesional», que esconde los que ahí no salen; un servidor de antes, igual que hoy', () => {
  assert.deepEqual(shownTexts(RULES, 'classic'), ['title', 'button', 'footnote', 'pay_total']);
  assert.deepEqual(shownTexts(RULES, 'pro'), ['pay_total', 'pro_title', 'pro_button', 'pro_support', 'pro_sub', 'pro_guarantee']);
  assert.deepEqual(shownTexts({ texts: { title: 'A', button: 'B' } }, undefined), ['title', 'button']);
});

test('los textos propios: vacío o igual al de entrada no es propio, salvo un opcional vaciado o uno que tapa el de siempre', () => {
  assert.deepEqual(ownTexts({ title: ' ', button: 'CONFIRMAR PEDIDO', pro_title: '', pro_sub: ' ', pro_guarantee: '', otro: 'x' }, RULES), { pro_sub: '' });
  assert.deepEqual(ownTexts({ button: 'LO QUIERO', pro_button: 'Confirmar mi pedido' }, RULES), { button: 'LO QUIERO', pro_button: 'Confirmar mi pedido' });
  assert.deepEqual(ownTexts({ pro_button: 'Confirmar mi pedido' }, RULES), {});
});

test('los que salen: «Profesional» toma el que el dueño cambió, si no escribió el suyo; el título no; un opcional vacío no sale', () => {
  const t = finalTexts({ title: 'MÍO 👇', button: 'LO QUIERO', footnote: 'Escríbenos', pro_support: '', pro_guarantee: ' Garantía total por 30 días ' }, RULES);
  assert.deepEqual([t.pro_title, t.pro_button, t.pro_support, t.pro_guarantee, t.pro_sub], ['Completa tu pedido', 'LO QUIERO', '', 'Garantía total por 30 días', 'Delivery gratis.']);
  assert.equal(finalTexts({ button: 'LO QUIERO', pro_button: 'Confirmar mi pedido' }, RULES).pro_button, 'Confirmar mi pedido');
  assert.equal(Array.from(finalTexts({ title: '👇'.repeat(400) }, RULES).title).length, 300);
});

test('los cambios sin guardar: el estilo cuenta uno y vaciar un opcional también', () => {
  assert.equal(designChanges({ ...D, style: 'pro' }, D, RULES), 1);
  assert.equal(designChanges({ ...D, texts: { pro_sub: '' } }, D, RULES), 1);
  assert.equal(designChanges({ ...D, texts: { pro_sub: '', pro_guarantee: '', title: '' } }, { ...D, texts: { pro_sub: '' } }, RULES), 0);
  assert.equal(designChanges({ ...D, style: undefined }, D, RULES), 0);
});

test('la vista previa: manda el estilo al formulario y sus esquinas son las de «Profesional»', () => {
  const x = previewDesign({ ...D, style: 'pro', radius: 22 }, { ...RULES, colors: COLORS });
  assert.match(previewCss(x), /--nvf-radius:8px;--nvf-card:12px;--nvf-line:#B2BCC7;--nvf-badge:#25833F;/); // la etiqueta, como el cargador
  assert.match(previewCss({ ...x, radius: 0 }), /--nvf-radius:0px;--nvf-card:0px/);
  assert.match(previewCss({ ...x, style: 'classic' }), /--nvf-radius:22px;font-family/);
  assert.match(previewDoc('http://127.0.0.1:1', '9001', 100, 1, x), /"style":"pro".*if\(D\.style\)c\.style=D\.style;/);
  // un servidor de antes no manda el estilo: no se le pone ninguno
  assert.ok(!('style' in previewDesign({ ...D, style: undefined }, { ...RULES, colors: COLORS })));
});

test('cada texto nuevo tiene su nombre y su grupo, una sola vez', () => {
  const keys = TEXT_GROUPS.flatMap((g) => g.keys);
  assert.equal(new Set(keys).size, keys.length);
  for (const k of keys) assert.ok(TEXT_LABELS[k], k);
});
