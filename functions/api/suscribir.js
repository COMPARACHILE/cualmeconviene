// Suscribirse escribiendo solo el correo, sin cuenta de Google (con confirmación por correo).
// POST /api/suscribir {correo, p?, r?, f?}  -> envía un correo con el enlace para confirmar. Todavía no suscribe a nadie.
//   p = ficha que quiere seguir (notebook/xxx) · r = quiere el resumen de bajadas · f = parte del sitio desde donde se pidió
// GET  /api/suscribir?d=..&t=..             -> página que confirma (envía sola el formulario; los antivirus que abren enlaces no confirman)
// POST /api/suscribir?d=..&t=..             -> queda suscrito
import {
  json, error, preparar, mismoOrigen, firmar, firmaValida, b64url, desdeB64url, idNuevo, ahora, hoyChile, limpiar,
  catalogo, proveedor, limiteDiario, leerAjuste, enviarCorreo, CLAVE_OK
} from '../_comun.js';
import { correoConfirmar } from '../_correos.js';
import { pagina } from '../_pagina.js';

const CORREO_OK = /^[^\s@<>"'(),;:\\]{1,64}@[a-z0-9](?:[a-z0-9.-]{0,180}[a-z0-9])?\.[a-z]{2,24}$/;
const LUGARES = new Set(['portada', 'categoria', 'ficha', 'guia', 'bajones', 'trasclic']);
const POR_CORREO = 3;     // confirmaciones por correo y por día
const POR_DIA = 120;      // confirmaciones por día en total: deja cupo a los avisos y al resumen
const DIAS_ENLACE = 7;
const MAX_AVISOS = 60;

const enc = new TextEncoder(), dec = new TextDecoder();

async function pedir(request, env) {
  if (!env.DB || !proveedor(env)) return error(503, 'Por ahora no podemos enviar correos. Inténtalo más tarde.');
  if (!mismoOrigen(request)) return error(403, 'Origen no permitido.');
  const cuerpo = await request.text();
  if (cuerpo.length > 1000) return error(413, 'Demasiado largo.');
  let d;
  try { d = JSON.parse(cuerpo); } catch { return error(400, 'Formato inválido.'); }
  if (!d || typeof d !== 'object') return error(400, 'Formato inválido.');
  if (d.w) return json({ ok: true }); // campo trampa: solo lo llenan los bots
  const correo = String(d.correo || '').trim().toLowerCase();
  if (correo.length > 200 || !CORREO_OK.test(correo) || correo.includes('..')) return error(400, 'Revisa tu correo: parece que le falta algo.');
  const p = CLAVE_OK.test(String(d.p || '')) ? String(d.p) : '';
  const r = d.r === true || !p;
  const f = LUGARES.has(d.f) ? d.f : '';

  await preparar(env);
  const dia = hoyChile();
  await env.DB.prepare('DELETE FROM confirmaciones WHERE dia < ?1').bind(dia).run();
  const total = (await env.DB.prepare('SELECT COALESCE(SUM(n), 0) AS n FROM confirmaciones WHERE dia = ?1').bind(dia).first()).n;
  const enviados = +((await leerAjuste(env, 'enviados:' + dia)) || 0);
  if (total >= POR_DIA || enviados >= limiteDiario(env)) return error(429, 'Hoy ya enviamos todos los correos que podemos. Inténtalo de nuevo mañana.');
  const toma = await env.DB.prepare(`INSERT INTO confirmaciones (correo, dia, n) VALUES (?1, ?2, 1)
    ON CONFLICT (correo, dia) DO UPDATE SET n = n + 1 WHERE n < ?3`).bind(correo, dia, POR_CORREO).run();
  if (!toma.meta.changes) return error(429, 'Ya te enviamos el correo para confirmar. Búscalo también en spam o promociones.');

  const eq = p ? (await catalogo(env, request)).equipos[p] : null;
  const datos = b64url(enc.encode(JSON.stringify({ c: correo, p, r, f, e: Math.floor(Date.now() / 1000) + DIAS_ENLACE * 86400 })));
  const sitio = new URL(request.url).origin;
  const enlace = `${sitio}/api/suscribir?d=${datos}&t=${await firmar(env, 'c:' + datos)}`;
  const c = correoConfirmar({ sitio, correo, enlace, equipo: eq ? eq[1] : p ? 'el equipo que elegiste' : '', resumen: r });
  try {
    await enviarCorreo(env, { para: correo, asunto: c.asunto, html: c.html, texto: c.texto });
  } catch (e) {
    console.log('No salió la confirmación:', String(e.message || e).slice(0, 200));
    await env.DB.prepare('UPDATE confirmaciones SET n = n - 1 WHERE correo = ?1 AND dia = ?2').bind(correo, dia).run();
    return error(502, 'No pudimos enviarte el correo. Inténtalo de nuevo en un momento.');
  }
  await env.DB.prepare(`INSERT INTO ajustes (clave, valor) VALUES (?1, '1')
    ON CONFLICT (clave) DO UPDATE SET valor = CAST(ajustes.valor AS INTEGER) + 1`).bind('enviados:' + dia).run();
  return json({ ok: true });
}

async function leerEnlace(request, env) {
  const q = new URL(request.url).searchParams;
  const d = q.get('d') || '', t = q.get('t') || '';
  if (!env.DB || !/^[A-Za-z0-9_-]{20,900}$/.test(d) || !(await firmaValida(env, 'c:' + d, t))) return null;
  try {
    const x = JSON.parse(dec.decode(desdeB64url(d)));
    return x.e > Date.now() / 1000 ? x : null;
  } catch { return null; }
}
const vencido = () => pagina('Este enlace ya no sirve', '<p>Venció o está incompleto. Vuelve al sitio y deja tu correo otra vez.</p><a class="b" href="/#avisos-correo">Volver a pedirlo</a>', 400);

export async function onRequestGet({ request, env }) {
  if (!(await leerEnlace(request, env))) return vencido();
  return pagina('Confirmando tu correo', `<p>Un segundo. Si no avanza, toca el botón.</p>
<form method="post" id="f"><button type="submit">Confirmar mi correo</button></form>
<script>document.getElementById('f').submit()</script>`);
}

async function confirmar(request, env) {
  const x = await leerEnlace(request, env);
  if (!x) return vencido();
  await preparar(env);
  const t = ahora();
  const buscar = () => env.DB.prepare("SELECT * FROM usuarios WHERE correo = ?1 ORDER BY (google LIKE 'correo:%') LIMIT 1").bind(x.c).first();
  let u = await buscar();
  if (!u) {
    // Sin cuenta de Google: si algún día entra con Google y el mismo correo, sesion.js une las dos
    await env.DB.prepare('INSERT INTO usuarios (id, google, correo, creado, ultimo) VALUES (?1, ?2, ?3, ?4, ?4) ON CONFLICT DO NOTHING')
      .bind(idNuevo(), 'correo:' + x.c, x.c, t).run();
    u = await buscar();
  }
  if (!u || u.bloqueado) return pagina('No pudimos suscribirte', '<p>Escríbenos a adictosdigitalesla@gmail.com y lo revisamos.</p>', 403);

  let sigue = '';
  if (x.p) {
    const eq = (await catalogo(env, request)).equipos[x.p];
    const precio = eq && eq[0] ? eq[0] : null;
    sigue = limpiar(eq ? eq[1] : '', 140) || 'el equipo que elegiste';
    await env.DB.prepare(`INSERT INTO avisos (usuario, producto, nombre, precio, stock, creado)
      SELECT ?1, ?2, ?3, ?4, ?5, ?6 WHERE (SELECT COUNT(*) FROM avisos WHERE usuario = ?1) < ${MAX_AVISOS} ON CONFLICT DO NOTHING`)
      .bind(u.id, x.p, sigue, precio, precio ? 1 : 0, t).run();
  }
  if (x.r) {
    await env.DB.prepare('UPDATE usuarios SET resumen = 1, consentimiento = ?2 WHERE id = ?1')
      .bind(u.id, `acepta resumen diario · ${t} · correo confirmado${x.f ? ' · desde ' + x.f : ''}`).run();
  } else if (!u.consentimiento) {
    await env.DB.prepare('UPDATE usuarios SET consentimiento = ?2 WHERE id = ?1')
      .bind(u.id, `acepta solo avisos de equipos · ${t} · correo confirmado${x.f ? ' · desde ' + x.f : ''}`).run();
  }
  const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const que = [
    sigue && `Te escribiremos si <b>${esc(sigue)}</b> baja de precio o vuelve a tener stock.`,
    x.r && 'Te llegará el resumen con las mayores bajadas, solo los días que haya.'
  ].filter(Boolean).map(s => `<p>${s}</p>`).join('');
  return pagina('Listo, ya estás suscrito', `${que}<p>Cada correo trae un enlace para darte de baja.</p>
<a class="b" href="${x.p ? '/' + x.p : '/bajones'}">${x.p ? 'Volver al equipo' : 'Ver las bajadas de hoy'}</a>
<script>try{localStorage.setItem('cmc-correo','1')}catch(e){}</script>`);
}

export async function onRequestPost({ request, env }) {
  return new URL(request.url).searchParams.has('d') ? confirmar(request, env) : pedir(request, env);
}
