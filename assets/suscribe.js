/* ¿Cuál me conviene? — Suscribirse con solo el correo (functions/api/suscribir.js).
   1) Bloque "Que el puma te avise" en portada, categorías, guías y fichas.
   2) Tarjeta al volver de una tienda: ofrece avisar si baja ese equipo. Se muestra una vez y, si la cierran, no vuelve en 14 días.
   Lo carga cmc.js. Si cambia este archivo, subir el ?v= que tiene allá. */
(() => {
  const ruta = location.pathname.replace(/\.html$/, '').replace(/\/$/, '') || '/';
  if (/^\/(panel|mi-cuenta)$/.test(ruta)) return;
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const leer = k => { try { return localStorage.getItem(k); } catch (_) { return null; } };
  const guardar = (k, v) => { try { localStorage.setItem(k, v); } catch (_) {} };
  const suscrito = () => leer('cmc-correo') === '1';
  const ficha = document.querySelector('#comentarios[data-producto]');
  const lugar = ruta === '/' ? 'portada' : ficha ? 'ficha' : ruta === '/bajones' ? 'bajones'
    : /^\/(guia\/|black-friday|calculadora|ofertas-reales)/.test(ruta) ? 'guia' : 'categoria';

  const css = document.createElement('style');
  css.textContent = `
.susB{width:min(1120px,100% - 32px);margin:36px auto;padding:24px;border-radius:20px;background:#0F2A3A;color:#EAF1F5;display:grid;gap:16px;align-items:center;font:400 16px/1.5 'DM Sans',system-ui,sans-serif;box-sizing:border-box;border-bottom:4px solid #D9824B}
main.wrap>.susB{width:100%}
.susB *,.susT *{box-sizing:border-box}
.susB h2,.susT h2{margin:0;font:800 1.45rem/1.15 'Bricolage Grotesque','Helvetica Neue',Arial,sans-serif;letter-spacing:-.02em;color:#fff;text-wrap:balance}
.susB p,.susT p{margin:6px 0 0;color:#C9D7DF;max-width:56ch}
.susCab{display:flex;gap:16px;align-items:center}
.susCab img{width:64px;height:64px;border-radius:50%;flex:none}
.susF label.susL{display:block;font-weight:700;font-size:14px;color:#fff;margin-bottom:6px}
.susFila{display:flex;gap:8px;flex-wrap:wrap}
.susFila input{flex:1 1 200px;min-width:0;min-height:48px;padding:0 14px;border:2px solid transparent;border-radius:12px;background:#fff;color:#10152B;font:400 16px/1 'DM Sans',system-ui,sans-serif}
.susFila input[aria-invalid=true]{border-color:#FF9A6B}
.susFila button{flex:0 0 auto;min-height:48px;padding:0 20px;border:0;border-radius:12px;background:#FFD84D;color:#2A2100;font:700 16px/1 'DM Sans',system-ui,sans-serif;cursor:pointer}
.susFila button:disabled{opacity:.6;cursor:progress}
.susF :focus-visible,.susX:focus-visible{outline:3px solid #FFD84D;outline-offset:2px}
.susF .susP{font-size:13px;margin-top:8px}
.susF .susP a{color:#fff}
.susF .susM{margin-top:8px;font-weight:600;color:#FFB994}
.susM:empty{display:none}
.susC{display:flex;gap:10px;align-items:flex-start;margin-top:10px;font-size:14px;color:#EAF1F5;min-height:28px;cursor:pointer}
.susC input{width:20px;height:20px;margin:1px 0 0;accent-color:#FFD84D;flex:none}
.susH{position:absolute;left:-9999px;width:1px;height:1px;overflow:hidden}
@media(max-width:479px){.susFila button{flex:1 1 100%}}
@media(min-width:820px){.susB{grid-template-columns:minmax(0,1.1fr) minmax(0,1fr);padding:28px 32px}}
.susT{position:fixed;z-index:60;left:16px;bottom:calc(16px + env(safe-area-inset-bottom,0px));width:min(400px,calc(100% - 32px));padding:20px;border-radius:18px;background:#0F2A3A;color:#EAF1F5;border-bottom:4px solid #D9824B;box-shadow:0 12px 40px rgba(8,12,40,.3);font:400 15px/1.5 'DM Sans',system-ui,sans-serif}
.susT h2{font-size:1.2rem;padding-right:36px}
.susT .susF{margin-top:12px}
.susX{position:absolute;top:6px;right:6px;width:44px;height:44px;border:0;border-radius:50%;background:none;color:#C9D7DF;font-size:26px;line-height:1;cursor:pointer}
@media(prefers-reduced-motion:no-preference){.susT{animation:susIn 220ms cubic-bezier(.23,1,.32,1)}@keyframes susIn{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:none}}}`;
  document.head.append(css);

  let nForm = 0;
  // Formulario común. op: {p: ficha a seguir, f: lugar, boton}
  function formulario(op) {
    const id = 'sus' + (++nForm);
    const f = document.createElement('form');
    f.className = 'susF'; f.noValidate = true;
    f.innerHTML = `<label class="susL" for="${id}">Tu correo</label>
      <div class="susFila"><input id="${id}" type="email" name="correo" autocomplete="email" inputmode="email" autocapitalize="off" spellcheck="false" maxlength="200" placeholder="nombre@correo.cl" aria-describedby="${id}m"><button type="submit">${esc(op.boton)}</button></div>
      <div class="susH" aria-hidden="true"><label>No llenar<input name="web" tabindex="-1" autocomplete="off"></label></div>
      ${op.p ? '<label class="susC"><input type="checkbox" name="r"><span>Envíame también las mayores bajadas de todo el sitio, los días que haya</span></label>' : ''}
      <p class="susM" id="${id}m" role="alert"></p>
      <p class="susP">Te das de baja con un clic. No compartimos tu correo. <a href="/#privacidad">Privacidad</a></p>`;
    const inp = f.correo, b = f.querySelector('button'), m = f.querySelector('.susM');
    const mal = t => { m.textContent = t; };
    inp.addEventListener('input', () => { mal(''); inp.removeAttribute('aria-invalid'); });
    f.addEventListener('submit', async e => {
      e.preventDefault();
      if (b.disabled) return;
      const correo = inp.value.trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(correo)) {
        inp.setAttribute('aria-invalid', 'true'); mal('Escribe tu correo completo, por ejemplo nombre@correo.cl.'); inp.focus(); return;
      }
      b.disabled = true; b.textContent = 'Enviando…'; mal('');
      let r, d = null;
      try {
        r = await fetch('/api/suscribir', { method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ correo, p: op.p || '', r: op.p ? f.r.checked : true, f: op.f, w: f.web.value }) });
        try { d = await r.json(); } catch (_) {}
      } catch (_) {}
      if (r && r.ok) {
        const ok = document.createElement('div');
        ok.className = 'susOk'; ok.tabIndex = -1; ok.setAttribute('role', 'status');
        ok.innerHTML = `<h2>Revisa tu correo</h2><p>Te enviamos un mensaje a <b>${esc(correo)}</b>. Toca «Confirmar mi correo» y listo. Si no lo ves, mira en spam o promociones.</p>`;
        f.replaceWith(ok); ok.focus({ preventScroll: true });
        if (op.listo) op.listo();
        return;
      }
      b.disabled = false; b.textContent = op.boton;
      mal((d && d.error) || 'No se pudo enviar. Revisa tu conexión e inténtalo de nuevo.');
    });
    return f;
  }
  window.cmcFormCorreo = formulario; // lo usa la ventana "Avísame" (comentarios.js)

  /* ---------- 1. Bloque fijo ---------- */
  function bloque() {
    if (suscrito()) return;
    const s = document.createElement('section');
    s.className = 'susB'; s.id = 'avisos-correo'; s.setAttribute('aria-labelledby', 'susBT');
    s.innerHTML = `<div class="susCab"><img src="/assets/puma-icono-192.png" alt="" width="64" height="64" loading="lazy" decoding="async">
      <div><h2 id="susBT">Que el puma te avise cuando baje</h2><p>Recibe las mayores bajadas de precio de Chile en tu correo. Solo los días que haya y sin crear una cuenta.</p></div></div>`;
    s.append(formulario({ f: lugar, boton: 'Quiero las bajadas' }));
    const q = x => document.querySelector(x);
    const dice = lugar === 'bajones' && q('main .gBtns');
    const primera = lugar === 'portada' && q('main > section');
    const guia = lugar === 'guia' && q('.gOtras') && q('.gOtras').closest('section');
    const antes = guia || q('section.indice') || q('footer.pie, footer.note, footer');
    if (dice) dice.after(s);
    else if (primera) primera.after(s);
    else if (antes) antes.before(s);
    else document.body.append(s);
    if (location.hash === '#avisos-correo') s.scrollIntoView();
  }
  bloque();

  /* ---------- 2. Al volver de una tienda ---------- */
  const cerrada = () => Date.now() - (+leer('cmc-tarjeta') || 0) < 14 * 864e5;
  let pend = null, puesta = false;
  const alTocar = e => {
    if (e.type === 'auxclick' && e.button !== 1) return;
    const a = e.target.closest('a[data-store]');
    if (!a) return;
    const url = ((window.CMC_FICHAS || {})[(a.dataset.id || '').replace(/^c-/, '')] || '').replace(/^\//, '');
    const p = ficha ? ficha.dataset.producto : url;
    if (!p) return;
    const caja = a.closest('article, li.p, .card');
    const h = caja && caja.querySelector('h2, h3');
    pend = { p, n: ficha ? ficha.dataset.nombre : a.dataset.n || (h ? h.textContent.trim() : ''), t: Date.now() };
  };
  document.addEventListener('click', alTocar);
  document.addEventListener('auxclick', alTocar);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible' || !pend || puesta || cerrada()) return;
    if (Date.now() - pend.t < 4000 || document.querySelector('dialog[open]')) return;
    const x = pend;
    puesta = true;
    const t = document.createElement('aside');
    t.className = 'susT'; t.setAttribute('aria-labelledby', 'susTT');
    t.innerHTML = `<button type="button" class="susX" aria-label="Cerrar">&times;</button><h2 id="susTT">¿Lo sigues pensando?</h2>
      <p>Te avisamos si baja ${x.n ? '<b>' + esc(x.n.slice(0, 90)) + '</b>' : 'este equipo'}.</p>`;
    const cerrar = () => { guardar('cmc-tarjeta', Date.now()); t.remove(); };
    t.append(formulario({ p: x.p, f: 'trasclic', boton: 'Avísame', listo: () => guardar('cmc-tarjeta', Date.now()) }));
    t.querySelector('.susX').addEventListener('click', cerrar);
    t.addEventListener('keydown', e => { if (e.key === 'Escape') cerrar(); });
    document.body.append(t);
  });
})();
