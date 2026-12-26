/* ¿Cuál me conviene? — capa compartida (ver cmc.css). Sin dependencias. */
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const fmt = n => '$' + Math.round(n).toLocaleString('es-CL');

  /* ---------- Altura de la cabecera fija, para que "ir a sección" no tape el título ---------- */
  const top = document.querySelector('header.top');
  const setHdr = () => {
    const sticky = top && getComputedStyle(top).position === 'sticky';
    document.documentElement.style.setProperty('--hdr', sticky ? top.offsetHeight + 'px' : '0px');
  };
  setHdr();
  addEventListener('resize', setHdr, { passive: true });

  /* ---------- Menú de categorías: en el celular se desliza de lado; mostrar la categoría actual ---------- */
  const cat = document.querySelector('.hd-cats [aria-current]');
  if (cat && cat.parentElement.scrollWidth > cat.parentElement.clientWidth) cat.parentElement.scrollLeft = Math.max(0, cat.offsetLeft - cat.parentElement.offsetLeft - 24);

  /* ---------- Gráfico de precios de la ficha: un puntito sigue la línea con el mouse o el dedo ----------
     Lee fechas y precios de data-d / data-v (los escribe fichas.py) y la forma de la línea del polyline.
     Muestra fecha, precio y cuánto más caro o barato estaba que hoy; marca el mínimo. Flechas del teclado también sirven. */
  const MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sept', 'oct', 'nov', 'dic'];
  const DIA = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
  document.querySelectorAll('.grafZona[data-v]').forEach(z => {
    const lin = z.querySelector('polyline'), svg = z.querySelector('svg');
    if (!lin || !svg) return;
    const vb = svg.viewBox.baseVal;
    const xy = lin.getAttribute('points').trim().split(/\s+/).map(p => p.split(',').map(Number));
    const vals = z.dataset.v.split(',').map(Number);
    const dias = z.dataset.d.split(',').map(s => { const [a, m, d] = s.split('-').map(Number); return new Date(a, m - 1, d); });
    const n = Math.min(xy.length, vals.length, dias.length);
    if (n < 2) return;
    const hoy = vals[n - 1], lo = Math.min(...vals.slice(0, n));
    const iMin = vals.lastIndexOf(lo, n - 1);
    const px = i => xy[i][0] / vb.width * 100, py = i => xy[i][1] / vb.height * 100;

    // Mínimo siempre marcado (si no es hoy y hubo cambios)
    if (iMin !== n - 1 && lo < Math.max(...vals.slice(0, n))) {
      const m = document.createElement('span');
      m.className = 'gMin'; m.style.left = px(iMin) + '%'; m.style.top = py(iMin) + '%';
      m.title = 'Precio más bajo: ' + fmt(lo);
      z.append(m);
    }
    const guia = Object.assign(document.createElement('span'), { className: 'gGuia' });
    const pto = Object.assign(document.createElement('span'), { className: 'gPto' });
    const tip = Object.assign(document.createElement('span'), { className: 'gTip' });
    tip.setAttribute('aria-hidden', 'true');
    const vivo = Object.assign(document.createElement('span'), { className: 'sr-only' });
    vivo.setAttribute('aria-live', 'polite');
    vivo.style.cssText = 'position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)';
    z.append(guia, pto, tip, vivo);
    z.tabIndex = 0;
    z.setAttribute('aria-label', 'Historial de precios: usa las flechas para recorrer los días');

    let act = -1, raf = 0;
    const mostrar = (i, anunciar) => {
      if (i === act) return;
      const primera = act < 0;
      act = i;
      const d = dias[i], v = vals[i], dif = v - hoy;
      const x = px(i), y = py(i);
      z.classList.add('gOn');
      // Al aparecer no se desliza desde el último punto: llega directo
      z.classList.toggle('gSalto', primera);
      guia.style.left = x + '%';
      pto.style.left = x + '%'; pto.style.top = y + '%';
      pto.classList.toggle('esMin', v === lo && lo < Math.max(...vals.slice(0, n)));
      const fecha = `${DIA[d.getDay()]} ${d.getDate()} ${MES[d.getMonth()]}` + (i === n - 1 ? ' · hoy' : '');
      let nota = '';
      if (i === n - 1) nota = v === lo && lo < Math.max(...vals.slice(0, n)) ? '<i class="b">El más bajo visto</i>' : '';
      else if (dif > 0) nota = `<i class="s">${fmt(dif)} más caro que hoy</i>`;
      else if (dif < 0) nota = `<i class="b">${fmt(-dif)} más barato que hoy</i>`;
      else nota = '<i>Igual que hoy</i>';
      if (i !== n - 1 && v === lo && lo < hoy) nota += '<i class="b">El más bajo visto</i>';
      tip.innerHTML = `<small>${fecha}</small><b>${fmt(v)}</b>${nota}`;
      // La burbuja va al lado del puntito (derecha, o izquierda en la segunda mitad) para no tapar la línea cercana
      tip.style.left = x + '%';
      tip.style.top = Math.max(22, Math.min(78, y)) + '%';
      tip.classList.toggle('izq', x > 55);
      if (anunciar) vivo.textContent = `${fecha}: ${fmt(v)}`;
      if (primera) requestAnimationFrame(() => z.classList.remove('gSalto'));
    };
    const ocultar = () => { act = -1; z.classList.remove('gOn'); };
    const cerca = clientX => {
      const r = z.getBoundingClientRect();
      const f = Math.max(0, Math.min(1, (clientX - r.left) / r.width)) * 100;
      let best = 0, dist = Infinity;
      for (let i = 0; i < n; i++) { const dd = Math.abs(px(i) - f); if (dd < dist) { dist = dd; best = i; } }
      return best;
    };
    z.addEventListener('pointermove', e => {
      const cx = e.clientX;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => mostrar(cerca(cx)));
    });
    z.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') mostrar(cerca(e.clientX)); });
    z.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') ocultar(); });
    // En el celular la burbuja queda al soltar el dedo; se va al tocar fuera del gráfico
    document.addEventListener('pointerdown', e => { if (!z.contains(e.target)) ocultar(); }, { passive: true });
    z.addEventListener('keydown', e => {
      const k = { ArrowLeft: -1, ArrowRight: 1, Home: -n, End: n }[e.key];
      if (k === undefined) { if (e.key === 'Escape') ocultar(); return; }
      e.preventDefault();
      mostrar(Math.max(0, Math.min(n - 1, (act < 0 ? n - 1 : act) + k)), true);
    });
    z.addEventListener('focus', () => { if (act < 0 && z.matches(':focus-visible')) mostrar(n - 1, true); });
    z.addEventListener('blur', ocultar);
  });

  /* ---------- Cupones: copiar el código; en las fichas (páginas fijas) quitar los vencidos ---------- */
  document.addEventListener('click', e => {
    const b = e.target.closest('.cupon[data-cupon]');
    if (!b || !navigator.clipboard) return;
    navigator.clipboard.writeText(b.dataset.cupon).then(() => {
      b.textContent = 'Copiado';
      setTimeout(() => { b.textContent = b.dataset.cupon; }, 1500);
    }, () => {});
  });
  document.querySelectorAll('[data-vence]').forEach(el => { if (Date.parse(el.dataset.vence) <= Date.now()) el.remove(); });
  // Precio con cupón en una página fija: al vencer vuelve el precio de la tienda hasta que se rehaga la página
  document.querySelectorAll('[data-hasta]').forEach(el => { if (Date.parse(el.dataset.hasta) <= Date.now()) el.textContent = el.dataset.sin; });

  /* ---------- Compartir: en el celular abre el menú del teléfono (WhatsApp, Instagram...); si no existe, queda el enlace de WhatsApp ---------- */
  document.addEventListener('click', e => {
    const b = e.target.closest('a[data-compartir]');
    if (!b || !navigator.share || !matchMedia('(pointer: coarse)').matches) return;
    e.preventDefault();
    navigator.share({ title: b.dataset.titulo, text: b.dataset.texto, url: b.dataset.url }).catch(() => {});
  });

  /* ---------- Resaltar la sección a la que se salta ---------- */
  const flash = el => {
    if (!el) return;
    el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash');
    clearTimeout(el._fl); el.classList.remove('out');
    el._fl = setTimeout(() => { el.classList.add('out'); setTimeout(() => el.classList.remove('flash', 'out'), 300); }, 1600);
  };
  document.addEventListener('click', e => {
    const g = e.target.closest('[data-go]');
    if (!g) return;
    const id = g.dataset.go;
    // Espera a que la página termine de desplazarse para que el resaltado se vea
    setTimeout(() => {
      const el = document.getElementById(id);
      if (!el || el.hidden) return;
      const head = el.querySelector('h2, h1') || el;
      if (head !== el) head.setAttribute('tabindex', '-1');
      head.focus({ preventScroll: true });
      flash(el);
    }, reduce.matches ? 30 : 420);
  });

  /* ---------- 1. Filtro de precio de dos puntos ---------- */
  const duals = [...document.querySelectorAll('[data-dual]')];
  const sync = () => duals.forEach(d => {
    const [lo, hi] = d.querySelectorAll('input[type=range]');
    const max = +hi.max || 1;
    if (+lo.value > +hi.value) lo.value = hi.value;
    d.style.setProperty('--a', (+lo.value / max) * 100 + '%');
    d.style.setProperty('--b', (+hi.value / max) * 100 + '%');
    // Si ambos puntos quedan juntos en el extremo derecho, el mínimo debe poder tomarse
    lo.classList.toggle('up', +lo.value >= max * 0.5);
    hi.classList.toggle('up', +lo.value < max * 0.5);
    lo.setAttribute('aria-valuetext', fmt(lo.value));
    hi.setAttribute('aria-valuetext', fmt(hi.value));
  });
  duals.forEach(d => {
    const [lo, hi] = d.querySelectorAll('input[type=range]');
    // En captura: corrige el cruce antes de que la página lea los valores
    d.addEventListener('input', e => {
      if (e.target === lo && +lo.value > +hi.value) lo.value = hi.value;
      if (e.target === hi && +hi.value < +lo.value) hi.value = lo.value;
      sync();
    }, true);
    // Tocar la barra (fuera de los puntos) mueve el punto más cercano
    d.addEventListener('pointerdown', e => {
      if (e.target.tagName === 'INPUT') return;
      const r = d.getBoundingClientRect();
      const step = +hi.step || 1;
      const v = Math.round(Math.min(1, Math.max(0, (e.clientX - r.left - 11) / (r.width - 22))) * +hi.max / step) * step;
      const near = Math.abs(v - lo.value) <= Math.abs(v - hi.value) && v <= +hi.value ? lo : hi;
      near.value = v; near.focus();
      near.dispatchEvent(new Event('input', { bubbles: true }));
      near.dispatchEvent(new Event('change', { bubbles: true }));
    });
  });
  window.cmcSync = sync;
  const tips = () => document.querySelectorAll('button[aria-label]').forEach(b => {
    if (b.textContent.trim().length <= 2 && !b.dataset.tip) b.dataset.tip = b.getAttribute('aria-label');
  });
  tips(); setTimeout(tips, 1500);
  sync();
  document.addEventListener('click', () => setTimeout(sync, 0));

  /* ---------- 8. Los ojos del puma siguen el cursor (solo con mouse) ---------- */
  if (!reduce.matches && matchMedia('(hover: hover) and (pointer: fine)').matches) {
    const big = document.querySelector('.mascot');
    let raf = 0;
    addEventListener('pointermove', e => {
      if (!big || raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        const r = big.getBoundingClientRect();
        const dx = (e.clientX - (r.left + r.width / 2)) / innerWidth;
        const dy = (e.clientY - (r.top + r.height * 0.35)) / innerHeight;
        document.querySelectorAll('#pumaHead .pupils').forEach(p => {
          p.setAttribute('transform', `translate(${(dx * 5).toFixed(2)} ${(dy * 4).toFixed(2)})`);
        });
      });
    }, { passive: true });
  }

  /* ---------- 8. Aparición escalonada, una sola vez, al entrar en pantalla ---------- */
  if ('IntersectionObserver' in window && !reduce.matches) {
    const io = new IntersectionObserver(es => es.forEach(en => {
      if (en.isIntersecting) { en.target.classList.add('stag'); io.unobserve(en.target); }
    }), { rootMargin: '0px 0px -10% 0px' });
    window.cmcStagger = el => { if (el) io.observe(el); };
  } else window.cmcStagger = () => {};

  /* ---------- 9. Opiniones ---------- */
  const PAGE = location.pathname.replace(/\.html$/, '').replace(/\/$/, '') || '/';
  const UP = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 11v9H4v-9z"/><path d="M7 11l4-7c1.4 0 2.3 1 2 2.4L12.5 10H18a2 2 0 0 1 2 2.3l-1.2 6A2 2 0 0 1 16.8 20H7"/></svg>';
  const DOWN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="transform:rotate(180deg)"><path d="M7 11v9H4v-9z"/><path d="M7 11l4-7c1.4 0 2.3 1 2 2.4L12.5 10H18a2 2 0 0 1 2 2.3l-1.2 6A2 2 0 0 1 16.8 20H7"/></svg>';
  const head = '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20.5l1.4-4.6A8 8 0 1 1 21 12z"/><path d="M8.5 11h.01M12 11h.01M15.5 11h.01"/></svg>';

  const btn = document.createElement('button');
  btn.type = 'button'; btn.className = 'fb-open'; btn.setAttribute('aria-haspopup', 'dialog');
  btn.innerHTML = head + '<span class="t">¿Qué te parece?</span>';
  btn.setAttribute('aria-label', 'Danos tu opinión sobre la página');
  const box = document.createElement('div');
  box.className = 'fb'; box.hidden = true; box.setAttribute('role', 'dialog'); box.setAttribute('aria-labelledby', 'fbT');
  box.innerHTML = `
    <button type="button" class="fb-x" aria-label="Cerrar">&times;</button>
    <form novalidate>
      <h2 id="fbT">¿Te sirvió la página?</h2>
      <p class="sub">Tu opinión decide qué agregamos después. Es anónima.</p>
      <div class="fb-vote" role="group" aria-label="¿Te gustó?">
        <button type="button" data-v="1" aria-pressed="false">${UP}Me gustó</button>
        <button type="button" data-v="-1" aria-pressed="false">${DOWN}No me convenció</button>
      </div>
      <label for="fbTxt">¿Qué mejorarías o te gustaría que agregáramos?</label>
      <textarea id="fbTxt" maxlength="600" placeholder="Ej.: comparar tablets, avisarme cuando baje un precio, más tiendas…"></textarea>
      <div class="hp" aria-hidden="true"><label>No llenar<input name="web" tabindex="-1" autocomplete="off"></label></div>
      <div class="row"><span class="cnt" aria-live="polite">0/600</span><button type="submit" class="fb-send">Enviar opinión</button></div>
      <p class="msg" aria-live="polite"></p>
    </form>`;
  document.body.append(btn, box);

  const form = box.querySelector('form'), ta = box.querySelector('textarea'), send = box.querySelector('.fb-send'), msg = box.querySelector('.msg'), cnt = box.querySelector('.cnt');
  let vote = 0;
  const ready = () => { if (vote || ta.value.trim().length >= 3) { msg.textContent = ''; msg.className = 'msg'; } };
  const open = () => { box.hidden = false; btn.hidden = true; (box.querySelector('.fb-vote button') || ta).focus(); };
  const close = () => { box.hidden = true; btn.hidden = false; btn.focus(); };
  btn.addEventListener('click', open);
  box.querySelector('.fb-x').addEventListener('click', close);
  box.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
  box.querySelectorAll('.fb-vote button').forEach(b => b.addEventListener('click', () => {
    vote = +b.dataset.v;
    box.querySelectorAll('.fb-vote button').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    ready();
  }));
  ta.addEventListener('input', () => { cnt.textContent = ta.value.length + '/600'; ready(); });
  form.addEventListener('submit', async e => {
    e.preventDefault();
    if (send.disabled) return;
    if (!vote && ta.value.trim().length < 3) {
      msg.className = 'msg err';
      msg.textContent = 'Marca "Me gustó" o "No me convenció", o escribe qué mejorarías.';
      box.querySelector('.fb-vote button').focus();
      return;
    }
    send.disabled = true; send.textContent = 'Enviando…'; msg.textContent = ''; msg.className = 'msg';
    try {
      const r = await fetch('/api/opinion', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ v: vote, t: ta.value.trim(), p: PAGE, w: form.web.value })
      });
      if (!r.ok && r.status !== 204) throw new Error(r.status);
      form.innerHTML = `<div class="ok"><img src="/assets/puma-icono-192.png" alt="" width="72" height="72"><h2>¡Gracias!</h2><p class="sub">Leemos cada opinión. Si nos dejaste una idea, la vamos a considerar para las próximas mejoras.</p></div>`;
      try { localStorage.setItem('cmc-fb', Date.now()); } catch (_) {}
      setTimeout(() => { if (!box.hidden) close(); }, 4000);
    } catch (_) {
      send.disabled = false; send.textContent = 'Enviar opinión';
      msg.className = 'msg err';
      msg.textContent = 'No se pudo enviar. Revisa tu conexión e inténtalo de nuevo.';
    }
  });
  // En teléfonos se muestra al bajar una pantalla (ver cmc.css, html.cmc-baja)
  const baja = () => document.documentElement.classList.toggle('cmc-baja', scrollY > innerHeight * 0.6);
  addEventListener('scroll', baja, { passive: true }); baja();
  // Si ya opinó en los últimos 30 días, el botón queda más discreto (solo el puma)
  try { if (Date.now() - (+localStorage.getItem('cmc-fb') || 0) < 2592e6) btn.querySelector('.t').remove(); } catch (_) {}
})();

/* ---------- El puma que acompaña al cursor (puma-cursor.js) ----------
   Se carga solo, al final, cuando la página ya está lista. Si cambia ese archivo, subir también el número de ?v=. */
(() => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || (navigator.connection || {}).saveData) return;
  const cargar = () => {
    const s = document.createElement('script');
    s.src = '/assets/puma-cursor.js?v=20261225';
    document.head.append(s);
  };
  const luego = () => ('requestIdleCallback' in window ? requestIdleCallback(cargar, { timeout: 2500 }) : setTimeout(cargar, 800));
  if (document.readyState === 'complete') luego(); else addEventListener('load', luego, { once: true });
})();

/* ---------- Suscribirse con el correo (suscribe.js) ---------- Si cambia ese archivo, subir también el número de ?v=. */
(() => {
  const s = document.createElement('script');
  s.src = '/assets/suscribe.js?v=20261226';
  document.head.append(s);
})();
