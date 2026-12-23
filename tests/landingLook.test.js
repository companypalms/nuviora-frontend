// «Copiar los colores de mi landing»: lo que revisa el panel antes de abrir la página y lo que acepta de ella.
//   node --test "tests/*.test.js"   (con Node 23 o más nuevo, que lee .ts solo)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { landingProblem, landingWithNonce, newNonce, readLanding, withLanding, contrast } from '../src/components/store-form/landingLook.ts';

const ORIGINS = ['https://meloon.store', 'http://127.0.0.1:8090'];
const KEYS = ['title', 'button'];
const N = 'a'.repeat(32);
const msg = (x = {}) => ({ nvf_colores: N, ok: true, colors: { title: '#014a9a', button: '#014A9A' }, font: 'Poppins', radius: 14, page: 'https://meloon.store/', ...x });

test('la dirección: completa, con https y de «Direcciones de tu tienda»', () => {
  assert.equal(landingProblem('https://meloon.store/products/cervimax?view=b', ORIGINS), null);
  assert.equal(landingProblem('http://127.0.0.1:8090/x.html', ORIGINS), null);
  assert.match(landingProblem('', ORIGINS), /Pega/);
  for (const u of ['meloon.store/x', 'http://meloon.store/x', 'javascript:alert(1)', 'https://a:b@meloon.store/']) assert.match(landingProblem(u, ORIGINS), /https:\/\//, u);
  for (const u of ['https://otra.com/x', 'https://meloon.store.otra.com/', 'https://meloon.store:444/']) assert.match(landingProblem(u, ORIGINS), /Direcciones de tu tienda/, u);
});

test('se abre con el número y su ?view=, sin las marcas del anuncio', () => {
  assert.equal(landingWithNonce('https://meloon.store/p?view=b&utm_source=fb&fbclid=1&nvf_equipo=1#x', N), `https://meloon.store/p?view=b&nvf_colores=${N}`);
  assert.match(newNonce(), /^[0-9a-f]{32}$/);
  assert.notEqual(newNonce(), newNonce());
});

test('lo que llega: con otro número no es; con un color raro no se toma nada; la letra y las esquinas raras quedan vacías', () => {
  assert.deepEqual(readLanding(msg(), N, KEYS), { ok: true, look: { colors: { title: '#014A9A', button: '#014A9A' }, font: 'Poppins', radius: 14 } });
  for (const x of [null, 'hola', {}, msg({ nvf_colores: 'b'.repeat(32) })]) assert.equal(readLanding(x, N, KEYS), null);
  for (const x of [{ ok: false }, { colors: null }, { colors: { title: '#014A9A' } }, { colors: { title: 'red;}', button: '#014A9A' } }]) assert.deepEqual(readLanding(msg(x), N, KEYS), { ok: false });
  assert.deepEqual(readLanding(msg({ font: "x'}", radius: 99, colors: { title: '#014A9A', button: '#014A9A', otro: '#000000' } }), N, KEYS).look,
    { colors: { title: '#014A9A', button: '#014A9A' }, font: null, radius: null });
});

test('el borrador: cambia colores, letra y esquinas; no toca los textos ni el estilo propio, ni anota un color igual al de siempre', () => {
  const d = { texts: { title: 'Mío' }, colors: { button: '#FF0000' }, font: 'Lato', radius: 6, custom_css: 'x' };
  assert.deepEqual(withLanding(d, { colors: { title: '#014A9A', background: '#FFFFFF' }, font: null, radius: null }, { title: '#1A73E8', background: '#FFFFFF' }),
    { texts: { title: 'Mío' }, colors: { title: '#014A9A' }, font: null, radius: 6, custom_css: 'x' });
  assert.equal(Math.round(contrast('#000', '#FFFFFF')), 21);
});
