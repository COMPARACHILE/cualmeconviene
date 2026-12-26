// Darse de baja de todos los correos con un clic (enlace al pie de cada correo).
// GET  /api/baja?u=..&t=..  -> página para confirmar (así los antivirus que abren enlaces no dan de baja a nadie)
// POST /api/baja?u=..&t=..  -> da de baja: sin resumen diario y sin avisos de equipos. La cuenta y los comentarios siguen.
import { preparar, firmaValida } from '../_comun.js';
import { pagina } from '../_pagina.js';

async function valido(request, env) {
  const q = new URL(request.url).searchParams;
  const u = q.get('u') || '', t = q.get('t') || '';
  if (!env.DB || !/^[A-Za-z0-9_-]{8,40}$/.test(u) || !(await firmaValida(env, 'b:' + u, t))) return null;
  return u;
}

export async function onRequestGet({ request, env }) {
  if (!(await valido(request, env))) return pagina('Enlace no válido', '<p>Este enlace no funciona o está incompleto. Puedes elegir tus correos desde <a href="/mi-cuenta">Mi cuenta</a>.</p>', 400);
  return pagina('¿Dejar de recibir correos?', `<p>Ya no te enviaremos el resumen diario ni avisos de precio. Tu cuenta y tus comentarios siguen igual.</p>
<form method="post"><button type="submit">Sí, no quiero más correos</button></form>
<p style="margin-top:14px"><a href="/mi-cuenta">Prefiero elegir qué correos recibir</a></p>`);
}

export async function onRequestPost({ request, env }) {
  const u = await valido(request, env);
  if (!u) return pagina('Enlace no válido', '<p>Este enlace no funciona o está incompleto. Puedes elegir tus correos desde <a href="/mi-cuenta">Mi cuenta</a>.</p>', 400);
  await preparar(env);
  await env.DB.batch([
    env.DB.prepare("UPDATE usuarios SET resumen = 0, consentimiento = ?2 WHERE id = ?1").bind(u, 'se dio de baja desde el correo · ' + new Date().toISOString()),
    env.DB.prepare('DELETE FROM avisos WHERE usuario = ?1').bind(u),
    env.DB.prepare("DELETE FROM correos WHERE usuario = ?1 AND enviado = ''").bind(u),
  ]);
  return pagina('Listo, no te escribiremos más', '<p>Te diste de baja de todos los correos. Si cambias de opinión, puedes volver a pedir avisos en la ficha de cualquier equipo.</p><a class="b" href="/">Volver a ¿Cuál me conviene?</a>');
}
