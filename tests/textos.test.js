// Los textos del formulario, revisados (dueño, 22/12/2026), el panel: qué sale con «Profesional», los nombres de los textos nuevos y los
// avisos de «Textos» (que no impiden guardar).
//   node --test "tests/*.test.js"   (con Node 23 o más nuevo, que lee .ts solo)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { finalTexts, ownTexts, previewCss, shownTexts, TEXT_GROUPS, TEXT_LABELS, textWarning } from '../src/components/store-form/storeForm.ts';
import { contrast } from '../src/components/store-form/landingLook.ts';

const NEW = ['delivery_wait_title', 'phone_hint', 'pay_label_one', 'pro_sub_start', 'pro_sub_start_cities', 'courier_office_loading', 'courier_try_city', 'courier_try_city_button',
  'size_placeholder', 'error_size', 'error_name', 'error_address', 'error_state', 'error_company', 'send_failed_paid', 'send_contact_message_check', 'pay_not_now', 'pay_not_now_paid',
  'shipping_start', 'pm_retry', 'receipt_loading', 'receipt_ready', 'pay_back', 'thanks_advisor_closed', 'thanks_text_plain', 'repeat_done_text', 'title_courier'];

test('B18: con «Profesional» no se editan los que ahí no salen', () => {
  const texts = Object.fromEntries(['title_courier', 'step_data', 'step_delivery', 'step_confirm', 'pay_step_1', 'pay_step_2', 'pay_step_3', 'pro_sub'].map((k) => [k, k]));
  assert.deepEqual(shownTexts({ texts }, 'pro'), ['step_data', 'pay_step_2', 'pro_sub']);
  assert.deepEqual(shownTexts({ texts }, 'classic'), Object.keys(texts).filter((k) => k !== 'pro_sub'));
});

test('B18: cada texto nuevo tiene su nombre y su grupo; ya no se habla de «agencia»', () => {
  const grouped = new Set(TEXT_GROUPS.flatMap((g) => g.keys));
  for (const k of NEW) assert.ok(TEXT_LABELS[k] && grouped.has(k), k);
  for (const [k, label] of Object.entries(TEXT_LABELS)) assert.doesNotMatch(label, /agencia/i, k);
});

test('B18: el aviso si le falta un dato del de entrada, o si es largo para un botón', () => {
  assert.equal(textWarning('cod_notice', 'Te lo llevamos gratis.', 'Te lo llevamos a {ciudad}.'), 'Le falta {ciudad}: así el cliente no ve ese dato.');
  assert.equal(textWarning('pay_amount_changed', 'Cambió', '{pagado} y {ahora}; {ahora}'), 'Le falta {pagado}, {ahora}: así el cliente no ve ese dato.');
  assert.equal(textWarning('cod_notice', 'En {ciudad}, gratis', 'Te lo llevamos a {ciudad}.'), null);
  assert.equal(textWarning('button', 'a'.repeat(30), 'CONFIRMAR PEDIDO'), null);
  assert.equal(textWarning('pro_button', 'a'.repeat(31), 'Confirmar mi pedido'), 'Es largo para un botón (31 letras): hasta 30 cabe en una línea.');
  assert.equal(textWarning('title', 'a'.repeat(31), 'PIDE EL TUYO'), null); // no es un botón
  assert.equal(textWarning('cod_notice', ' ', '{ciudad}'), null); // vacío: sale el de entrada
});

test('la línea antes de elegir el lugar toma la que el dueño escribió (o quitó), y las dos se editan', () => {
  const rules = { texts: { pro_sub: 'Delivery gratis.', pro_sub_start: 'A toda Venezuela.' }, text_from: { pro_sub_start: 'pro_sub' }, text_optional: ['pro_sub'] };
  assert.deepEqual(shownTexts(rules, 'pro'), ['pro_sub', 'pro_sub_start']);
  assert.equal(finalTexts({ pro_sub: 'La mía' }, rules).pro_sub_start, 'La mía');
  assert.equal(finalTexts({ pro_sub: '' }, rules).pro_sub_start, '');
  assert.equal(finalTexts({ pro_sub: 'La mía', pro_sub_start: 'Otra' }, rules).pro_sub_start, 'Otra');
  assert.deepEqual(ownTexts({}, rules), {});
});

test('la vista previa: «Ahorras» se lee también con el color de la oferta', () => {
  const colors = { text: '#333333', background: '#FFFFFF', button: '#0A6CFF', title: '#1A73E8', border: '#D9D9D9', field_icon_bg: '#E5E5E5', badge: '#2EA44F', badge_text: '#FFFFFF',
    offer_selected: '#2EA44F', offer_selected_bg: '#E3F5E8' };
  const save = /--nvf-save:(#[0-9A-Fa-f]{6})/.exec(previewCss({ style: 'classic', colors, radius: 10, font: null }))[1];
  assert.ok(contrast(save, '#E3F5E8') >= 4.5 && contrast(save, '#FFFFFF') >= 4.5);
});
