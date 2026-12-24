/* ¿Cuál me conviene? — piezas del rediseño del 19-10-2026 (sin dependencias).
   Se carga en <head> SIN defer, antes del código de cada página, porque las páginas arman sus tarjetas
   con CMC.tarjeta apenas leen los datos. Nada aquí toca el DOM al cargarse: CMC.filtros y CMC.guia
   se llaman desde cada página cuando el documento ya está listo (DOMContentLoaded). */
/* =====================================================================================
   Rediseño 19-10-2026: tarjeta compacta, sello del puma, filtros en panel y asistente.
   Cada página usa estas piezas con window.CMC (tarjeta, sello, pago, nota, filtros, guia).
   ===================================================================================== */
(() => {
  const D = document;
  const CMC = window.CMC = window.CMC || {};
  const fmt = n => '$' + Math.round(n).toLocaleString('es-CL');
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const PUMA = '/assets/puma-sello.webp';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const fire = (el, t) => el && el.dispatchEvent(new Event(t, { bubbles: true }));
  CMC.fmt = fmt; CMC.esc = esc;

  /* Monto corto: $500 mil, $1,2 M */
  CMC.corto = n => n >= 1e6 ? '$' + (n / 1e6).toLocaleString('es-CL', { maximumFractionDigits: 1 }) + ' M' : '$' + Math.round(n / 1000) + ' mil';

  /* Medio de pago del precio: etiqueta corta en vez de asterisco */
  CMC.pago = o => o && o.p0 ? `<span class="pago cup" title="Precio con el cupón ${esc(o.cup.c)}. Sin cupón ${fmt(o.p0)}">con cupón</span>` : !o || !o.c ? '' : `<span class="pago" title="${esc(o.note || 'Precio con un medio de pago de la tienda')}">${/transfer/i.test(o.note || '') ? 'transferencia' : 'con tarjeta'}</span>`;

  /* Sello del puma: solo para el mejor calidad-precio de cada grupo */
  /* 16-12-2026: lleva la huella del puma y siempre dice por qué lo eligió */
  const HUELLA = '<svg class="huella" viewBox="0 0 24 24" aria-hidden="true"><ellipse cx="12" cy="16" rx="5.2" ry="4.4"/><ellipse cx="5.6" cy="10" rx="2.2" ry="2.8"/><ellipse cx="9.6" cy="6.2" rx="2.2" ry="2.9"/><ellipse cx="14.4" cy="6.2" rx="2.2" ry="2.9"/><ellipse cx="18.4" cy="10" rx="2.2" ry="2.8"/></svg>';
  CMC.huella = HUELLA;
  CMC.sello = extra => `<span class="sello"><span class="selloH">${HUELLA}</span><span>Elegido por el puma<small>${esc(extra || 'Mejor calidad-precio hoy')}</small></span></span>`;
  /* Por qué el puma eligió este equipo, con sus precios de hoy */
  CMC.motivo = (os, ficha) => {
    const b = os[0], m = window.CMC_MINIMOS && window.CMC_MINIMOS[ficha];
    if (m && b.p <= m[0]) return 'Nunca lo vimos tan barato';
    if (os.length > 2 && os[os.length - 1].p > b.p) return `El más barato de ${os.length} tiendas`;
    return 'Mejor calidad-precio hoy';
  };

  /* Sello "Mínimo histórico": el equipo está en su precio más bajo desde que lo seguimos.
     Los datos vienen de assets/fichas.js (CMC_MINIMOS, lo arma herramientas/fichas.py con cada cambio de precios).
     Si el precio de la tarjeta ya es mayor que el del mínimo, no se muestra. */
  const MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sept', 'oct', 'nov', 'dic'];
  CMC.minimo = (ficha, precio) => {
    const m = window.CMC_MINIMOS && window.CMC_MINIMOS[ficha];
    if (!m || !(precio > 0) || precio > m[0]) return '';
    const [, mo, d] = String(m[1]).split('-');
    const f = `${+d} ${MES[+mo - 1] || ''}`.trim();
    return `<span class="minimo" title="El precio más bajo que hemos visto para este equipo desde el ${esc(f)}"><img src="${PUMA}" alt="" width="26" height="26" decoding="async"><span>Mínimo histórico<small>El más bajo desde el ${esc(f)}</small></span></span>`;
  };

  /* Cupón de una tienda (o.cup: c código, l etiqueta, app, v vencimiento, pc precio aproximado con cupón, sf = la tienda no informa el vencimiento).
     Lo arma herramientas/precios.py. Al vencer deja de mostrarse solo, aunque la página no se haya actualizado. */
  const cupFecha = v => {
    const z = { timeZone: 'America/Santiago' }, d = new Date(v);
    const dia = x => `${x.toLocaleDateString('es-CL', { ...z, day: 'numeric' })} ${MES[+x.toLocaleDateString('es-CL', { ...z, month: 'numeric' }) - 1]}`;
    const h = d.toLocaleTimeString('es-CL', { ...z, hour: 'numeric', minute: '2-digit', hour12: false }).replace(/^0(\d)/, '$1');
    return /^(0|00|24):00$/.test(h) ? `hasta el ${dia(new Date(d - 6e4))}` : `vence el ${dia(d)}, ${h}`;
  };
  CMC.cuponVivo = o => !!(o && o.cup && o.cup.c) && !(Date.parse(o.cup.v) <= Date.now());
  /* El precio con cupón es el precio principal: ordena, filtra y compara como cualquier otro. Se calcula al abrir la
     página, así que al vencer el cupón vuelve solo el precio de la tienda. p0 guarda ese precio y c0 si pedía tarjeta.
     En los datos, p sigue siendo el precio de la tienda (lectura diaria, historial, mínimos y avisos). */
  CMC.usarCupones = lista => {
    lista.forEach(e => {
      e.offers.forEach(o => {
        if (!CMC.cuponVivo(o) || !o.cup.pc || o.cup.pc >= o.p) return;
        o.p0 = o.p; o.c0 = o.c; o.p = o.cup.pc; delete o.c;
        o.note = 'Con cupón ' + o.cup.c;
      });
      e.offers.sort((a, b) => a.p - b.p);
    });
  };
  CMC.cupon = (o, tienda) => {
    const q = o.cup, base = o.p0 && o.c0 ? 'Calculado sobre el precio sin tarjeta. ' : o.p0 ? 'Calculado sobre el precio publicado. ' : '';
    const que = q.app ? `Cupón de la app de ${tienda}` : `${q.l || 'Cupón'} en ${tienda}`;
    return `<p class="c3-cupon"><button type="button" class="cupon" data-cupon="${esc(q.c)}" aria-label="Copiar cupón ${esc(q.c)}" title="Copiar">${esc(q.c)}</button><span title="${esc(base + 'El descuento se aplica al pagar y se confirma en la tienda.')}">${esc(que)}${o.p0 ? ` · sin cupón ${fmt(o.p0)}` : ''} · ${q.sf ? 'la tienda no informa hasta cuándo' : esc(cupFecha(q.v))}</span></p>`;
  };

  /* Nota de potencia de 1 a 10: el puesto del equipo entre todos los del sitio (10 = de los más potentes) */
  CMC.escala = vals => {
    const s = vals.filter(v => v > 0).sort((a, b) => a - b);
    return v => {
      if (!(v > 0) || !s.length) return 0;
      let lo = 0, hi = s.length;
      while (lo < hi) { const m = (lo + hi) >> 1; if (s[m] <= v) lo = m + 1; else hi = m; }
      return Math.max(1, Math.min(10, Math.ceil(lo / s.length * 10)));
    };
  };
  /* Puntaje de benchmark con barra (la barra compara con el equipo más potente del sitio) */
  CMC.medidor = (t, valor, pct, que) => `<span class="bmk"${que ? ` title="${esc(que)}"` : ''}><span class="bmk-t">${esc(t)}</span><span class="nota-b" aria-hidden="true"><i style="width:${Math.max(2, Math.min(100, pct)).toFixed(1)}%"></i></span><b>${esc(valor)}</b></span>`;
  CMC.nota = (n, que) => !n ? '' : `<span class="nota" title="${esc(que || 'Potencia comparada con los demás equipos del sitio')}"><span>Potencia</span><span class="nota-b" aria-hidden="true"><i style="width:${n * 10}%"></i></span><span><b>${n}</b>/10</span></span>`;

  /* Tarjeta compacta, igual en las cuatro categorías */
  CMC.tarjeta = e => {
    const os = e.os, b = os[0], hi = os[os.length - 1], T = e.tiendas;
    const nom = s => (T[s] || { name: s }).name, col = s => (T[s] || {}).color || '#888';
    const multi = os.length > 1;
    const empate = os.filter(o => o.p === b.p).length;
    const donde = !multi ? `Solo en ${nom(b.s)}`
      : hi.p === b.p ? `Mismo precio en ${os.length} tiendas`
      : `${nom(b.s)}${empate > 1 ? ' y ' + (empate - 1) + ' más' : ''} · ${os.length} tiendas`;
    const conCupon = os.find(CMC.cuponVivo);
    const ml = (window.CMC_ML || {})[String(e.dataId).replace(/^c-/, '')];   // enlace a Mercado Libre, si hay
    const mlAf = ml && /^https:\/\/(meli\.la|www\.mercadolibre\.cl\/social)\//.test(ml);   // los del generador de afiliados
    const ir = `class="offer c3-ir" data-id="${esc(e.dataId)}" data-store="${b.s}" href="${esc(b.url)}" target="_blank" rel="noopener nofollow sponsored"`;
    const fila = o => `<li><a class="offer${o.p === b.p ? ' best' : ''}" data-id="${esc(e.dataId)}" data-store="${o.s}" href="${esc(o.url)}" target="_blank" rel="noopener nofollow sponsored"><i class="dot" style="background:${col(o.s)}"></i><span class="oname">${nom(o.s)}${o.note || o.seller || CMC.cuponVivo(o) ? `<small>${esc([CMC.cuponVivo(o) && !o.p0 ? 'Cupón ' + o.cup.c : '', o.note, o.seller].filter(Boolean).join(' · '))}</small>` : ''}</span><span class="oprice">${fmt(o.p)}${o.p > b.p ? `<small>+${fmt(o.p - b.p)}</small>` : ''}</span></a></li>`;
    return `<article class="c3${e.sello ? ' elegido' : ''}"${e.anchor ? ` id="${esc(e.anchor)}"` : ''}>
      <a class="c3-foto pvA" href="${esc(e.ficha)}" tabindex="-1" aria-hidden="true">${e.art}</a>
      <div class="c3-info">
        ${e.sello ? CMC.sello(e.sello === true ? CMC.motivo(os, e.ficha) : e.sello) : ''}
        ${CMC.minimo(e.ficha, b.p)}
        ${e.tags && e.tags.length ? `<p class="c3-tags">${e.tags.join('')}</p>` : ''}
        <h3><a class="aFicha" href="${esc(e.ficha)}">${esc(e.nombre)}</a></h3>
        <p class="c3-spec">${esc(e.spec)}</p>
        ${e.nota || ''}
        <p class="c3-precio"><span class="price">${fmt(b.p)}</span>${CMC.pago(b)}</p>
        <p class="c3-donde"><i class="dot" style="background:${col(b.s)}"></i>${esc(donde)}</p>
        ${conCupon ? CMC.cupon(conCupon, nom(conCupon.s)) : ''}
        ${multi && hi.p > b.p ? `<p class="c3-ahorro">Ahorras ${fmt(hi.p - b.p)}</p>` : ''}
        <div class="c3-acc"><a ${ir}>Ir a ${nom(b.s)}</a>${multi ? `<button type="button" class="c3-ver" aria-expanded="false">${os.length} precios</button>` : ''}</div>
        ${ml ? `<p class="c3-ml"><a class="offer" data-id="${esc(e.dataId)}" data-store="ml" href="${esc(ml)}" target="_blank" rel="noopener nofollow${mlAf ? ' sponsored' : ''}">Ver en Mercado Libre</a><small>${mlAf ? 'Enlace de afiliado, sin comparar precio' : 'Sin comparar precio'}</small></p>` : ''}
        ${multi ? `<ul class="c3-tiendas" hidden aria-label="Precio en cada tienda">${os.map(fila).join('')}</ul>` : ''}
        ${e.extra || ''}
      </div></article>`;
  };
  D.addEventListener('click', ev => {
    const v = ev.target.closest('.c3-ver');
    if (!v) return;
    const ul = v.closest('article').querySelector('.c3-tiendas');
    const abrir = ul.hidden;
    ul.hidden = !abrir; v.setAttribute('aria-expanded', String(abrir));
  });

  /* Fotos: cuadro gris hasta que cargan */
  const ok = im => { if (im.complete && im.naturalWidth) im.classList.add('ok'); };
  D.addEventListener('load', ev => { if (ev.target.tagName === 'IMG' && ev.target.classList.contains('foto')) ev.target.classList.add('ok'); }, true);
  const marcaFotos = () => D.querySelectorAll('img.foto:not(.ok)').forEach(ok);
  marcaFotos(); setTimeout(marcaFotos, 800);

  /* Precio: mover los dos puntos sin que se crucen */
  CMC.rango = (a, b) => {
    const lo = D.getElementById('budgetMin'), hi = D.getElementById('budget');
    if (!lo || !hi) return;
    const max = +hi.max;
    lo.value = 0; fire(lo, 'input');
    hi.value = b == null || b > max ? max : b; fire(hi, 'input');
    lo.value = Math.min(a || 0, +hi.value); fire(lo, 'input');
    fire(hi, 'change');
  };
  CMC.marcar = sel => { const i = D.querySelector(sel); if (i && !i.checked) { i.checked = true; fire(i, 'change'); } };
  CMC.pulsar = sel => { const b = D.querySelector(sel); if (b) b.click(); };
  CMC.elegir = (sel, v) => { const s = D.querySelector(sel); if (s) { s.value = v; fire(s, 'change'); } };

  /* ---------- Barra fija "Filtros | Ordenar", panel a pantalla completa y filtros activos ---------- */
  CMC.filtros = cfg => {
    const panel = D.getElementById('panel'), res = D.getElementById('compara'), count = D.getElementById('count');
    if (!panel || !res || !count) return;
    const noun = cfg.noun || 'equipos', uno = cfg.uno || 'equipo';
    const lo = D.getElementById('budgetMin'), hi = D.getElementById('budget');
    const sortSel = D.getElementById('sortF');

    // Rangos de precio en botones
    const rW = panel.querySelector('[data-rangos]');
    let rangos = [];
    if (rW && hi) {
      rangos = rW.dataset.rangos.split(',').map(x => { const [a, b] = x.split('-'); return [+a || 0, b ? +b : null]; });
      rW.innerHTML = rangos.map(([a, b], i) => `<button type="button" data-r="${i}" aria-pressed="false">${!a ? 'Hasta ' + CMC.corto(b) : !b ? 'Más de ' + CMC.corto(a) : CMC.corto(a).replace(' mil', '') + ' a ' + CMC.corto(b)}</button>`).join('');
      rW.addEventListener('click', ev => {
        const bt = ev.target.closest('[data-r]'); if (!bt) return;
        const [a, b] = rangos[+bt.dataset.r];
        if (bt.getAttribute('aria-pressed') === 'true') CMC.rango(0, null); else CMC.rango(a, b);
      });
    }
    const rangoTxt = () => {
      const a = +lo.value, b = +hi.value, max = +hi.max;
      return a && b < max ? CMC.corto(a) + ' a ' + CMC.corto(b) : a ? 'Desde ' + CMC.corto(a) : 'Hasta ' + CMC.corto(b);
    };

    // "Más filtros": lo avanzado queda plegado
    const adv = cfg.avanzado && D.getElementById(cfg.avanzado);
    if (adv) {
      const mb = D.createElement('button');
      mb.type = 'button'; mb.className = 'masF'; mb.setAttribute('aria-expanded', 'false'); mb.setAttribute('aria-controls', adv.id);
      mb.textContent = 'Más filtros';
      adv.before(mb); adv.hidden = true;
      mb.addEventListener('click', () => { adv.hidden = !adv.hidden; mb.setAttribute('aria-expanded', String(!adv.hidden)); });
    }

    // Barra
    const bar = D.createElement('div'); bar.className = 'fbar';
    bar.innerHTML = `<button type="button" class="fbar-btn" aria-haspopup="dialog" aria-controls="panel"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M7 12h10M10 18h4"/></svg>Filtros<b></b></button><p class="fbar-n" aria-live="polite"></p>`;
    if (sortSel) {
      const lab = D.createElement('label'); lab.className = 'fbar-orden';
      lab.innerHTML = '<span class="sr">Ordenar por</span>';
      lab.append(sortSel); bar.append(lab);
    }
    const act = D.createElement('div'); act.className = 'activos'; act.setAttribute('aria-label', 'Filtros activos');
    res.prepend(act); res.prepend(bar);

    // Panel: cabecera y pie solo en el celular
    const body = D.createElement('div'); body.className = 'sheet-body';
    while (panel.firstChild) body.append(panel.firstChild);
    const head = D.createElement('div'); head.className = 'sheet-hd';
    head.innerHTML = '<p>Filtros</p><button type="button" class="sheet-x" aria-label="Cerrar filtros">✕</button>';
    const foot = D.createElement('div'); foot.className = 'sheet-ft';
    foot.innerHTML = '<button type="button" class="sheet-limpiar">Limpiar</button><button type="button" class="sheet-ver">Ver resultados</button>';
    panel.append(head, body, foot);
    panel.classList.add('sheet');
    const btn = bar.querySelector('.fbar-btn');
    const mq = matchMedia('(max-width: 959px)');
    const abrir = () => {
      panel.classList.add('open'); D.documentElement.classList.add('sheet-on');
      panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-modal', 'true'); panel.setAttribute('aria-label', 'Filtros');
      btn.setAttribute('aria-expanded', 'true');
      head.querySelector('.sheet-x').focus();
    };
    const cerrar = () => {
      if (!panel.classList.contains('open')) return;
      panel.classList.remove('open'); D.documentElement.classList.remove('sheet-on');
      ['role', 'aria-modal', 'aria-label'].forEach(a => panel.removeAttribute(a));
      btn.setAttribute('aria-expanded', 'false');
      const y = res.getBoundingClientRect().top + scrollY - 4;
      if (Math.abs(scrollY - y) > 40) scrollTo({ top: y, behavior: 'auto' });
      btn.focus({ preventScroll: true });
    };
    CMC.cerrarFiltros = cerrar;
    btn.addEventListener('click', abrir);
    head.querySelector('.sheet-x').addEventListener('click', cerrar);
    foot.querySelector('.sheet-ver').addEventListener('click', cerrar);
    foot.querySelector('.sheet-limpiar').addEventListener('click', () => { const r = D.getElementById('resetAll'); if (r) r.click(); });
    panel.addEventListener('keydown', ev => {
      if (!panel.classList.contains('open')) return;
      if (ev.key === 'Escape') { ev.preventDefault(); cerrar(); return; }
      if (ev.key !== 'Tab') return;
      const f = [...panel.querySelectorAll('button, input, select, summary, a[href]')].filter(x => x.offsetParent !== null && !x.disabled);
      if (!f.length) return;
      if (ev.shiftKey && D.activeElement === f[0]) { ev.preventDefault(); f[f.length - 1].focus(); }
      else if (!ev.shiftKey && D.activeElement === f[f.length - 1]) { ev.preventDefault(); f[0].focus(); }
    });
    mq.addEventListener('change', () => { if (!mq.matches) cerrar(); });

    // Filtros activos como etiquetas que se quitan con un toque
    const defs = new Map();
    panel.querySelectorAll('select').forEach(s => defs.set(s, s.value));
    const texto = i => {
      const sp = i.closest('label') && i.closest('label').querySelector('span');
      return sp ? (sp.firstChild ? sp.firstChild.textContent : sp.textContent).trim() : i.value;
    };
    const lista = () => {
      const out = [];
      const cat = count.querySelector('.catChip');
      if (cat) out.push([cat.textContent.replace('✕', '').trim(), () => cat.click()]);
      panel.querySelectorAll('input[type=checkbox]:checked').forEach(i => out.push([texto(i), () => { i.checked = false; fire(i, 'change'); }]));
      panel.querySelectorAll('input[type=radio]:checked').forEach(i => {
        if (i.defaultChecked) return;
        const d = [...panel.querySelectorAll(`input[type=radio][name="${i.name}"]`)].find(x => x.defaultChecked);
        out.push([texto(i), () => { if (d) { d.checked = true; fire(d, 'change'); } }]);
      });
      panel.querySelectorAll('.seg').forEach(g => {
        const bs = [...g.querySelectorAll('button')], on = bs.find(x => x.getAttribute('aria-pressed') === 'true');
        if (on && on !== bs[0]) out.push([on.textContent.trim(), () => bs[0].click()]);
      });
      panel.querySelectorAll('select').forEach(s => {
        if (s.value === defs.get(s)) return;
        const lab = s.labels && s.labels[0] ? s.labels[0].textContent.trim() + ': ' : '';
        out.push([lab + s.options[s.selectedIndex].text, () => { s.value = defs.get(s); fire(s, 'change'); }]);
      });
      if (lo && hi && (+lo.value > 0 || +hi.value < +hi.max)) out.push([rangoTxt(), () => CMC.rango(0, null)]);
      const q = D.getElementById('q');
      if (q && q.value.trim()) out.push([`"${q.value.trim()}"`, () => { q.value = ''; fire(q, 'input'); }]);
      return out;
    };
    let quitar = [];
    act.addEventListener('click', ev => { const b = ev.target.closest('button[data-i]'); if (b && quitar[+b.dataset.i]) quitar[+b.dataset.i](); });
    const pinta = () => {
      const l = lista();
      quitar = l.map(x => x[1]);
      act.innerHTML = l.map((x, i) => `<button type="button" data-i="${i}" aria-label="Quitar ${esc(x[0])}">${esc(x[0])}</button>`).join('');
      const nb = l.filter(x => !/^"/.test(x[0])).length;
      btn.querySelector('b').textContent = nb ? nb : '';
      const m = (count.querySelector('b') || count).textContent.replace(/\D/g, '');
      const n = +m || 0;
      bar.querySelector('.fbar-n').innerHTML = `<b>${n}</b><span> ${n === 1 ? uno : noun}</span>`;
      foot.querySelector('.sheet-ver').textContent = n ? `Ver ${n} ${n === 1 ? uno : noun}` : 'Sin resultados: cambia los filtros';
      if (rW && hi) rW.querySelectorAll('[data-r]').forEach(bt => {
        const [a, b] = rangos[+bt.dataset.r];
        bt.setAttribute('aria-pressed', String(+lo.value === a && +hi.value === (b == null ? +hi.max : Math.min(b, +hi.max))));
      });
    };
    new MutationObserver(pinta).observe(count, { childList: true, subtree: true, characterData: true });
    pinta();
    CMC.pintaFiltros = pinta;
  };

  /* ---------- Asistente "Ayúdame a elegir": tres preguntas, una por pantalla ---------- */
  CMC.guia = cfg => {
    const box = D.createElement('div');
    box.className = 'guia'; box.hidden = true;
    box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-labelledby', 'guiaQ');
    box.innerHTML = `<div class="guia-box"><div class="guia-top"><div class="guia-paso" aria-hidden="true"></div><button type="button" class="guia-x" aria-label="Cerrar">✕</button></div>
      <div class="guia-q"><img src="${PUMA}" alt="" width="56" height="56"><h2 id="guiaQ"></h2></div>
      <div class="guia-ops"></div>
      <div class="guia-pie"><button type="button" class="guia-atras">← Atrás</button><button type="button" class="guia-igual">Me da igual</button></div></div>`;
    D.body.append(box);
    let paso = 0, resp = [], origen = null;
    const P = cfg.pasos;
    const pinta = () => {
      const p = P[paso];
      box.querySelector('.guia-paso').innerHTML = P.map((_, i) => `<i class="${i <= paso ? 'on' : ''}"></i>`).join('');
      box.querySelector('#guiaQ').textContent = p.q;
      box.querySelector('.guia-ops').innerHTML = p.ops.map((o, i) => `<button type="button" data-o="${i}">${esc(o.t)}${o.d ? `<small>${esc(o.d)}</small>` : ''}</button>`).join('');
      box.querySelector('.guia-atras').style.visibility = paso === 0 ? 'hidden' : 'visible';
      const f = box.querySelector('.guia-ops button'); if (f) f.focus();
    };
    const cerrar = () => { box.hidden = true; D.documentElement.classList.remove('sheet-on'); if (origen) origen.focus({ preventScroll: true }); };
    const termina = () => {
      cerrar();
      if (cfg.antes) cfg.antes();
      resp.forEach(r => { if (r && r.a) r.a(); });
      if (cfg.despues) cfg.despues(resp);
      const res = D.getElementById('compara');
      if (res) setTimeout(() => res.scrollIntoView({ behavior: reduce.matches ? 'auto' : 'smooth', block: 'start' }), 60);
    };
    const sigue = r => { resp[paso] = r; if (paso < P.length - 1) { paso++; pinta(); } else termina(); };
    box.querySelector('.guia-ops').addEventListener('click', ev => { const b = ev.target.closest('[data-o]'); if (b) sigue(P[paso].ops[+b.dataset.o]); });
    box.querySelector('.guia-igual').addEventListener('click', () => sigue(null));
    box.querySelector('.guia-atras').addEventListener('click', () => { if (paso) { paso--; pinta(); } });
    box.querySelector('.guia-x').addEventListener('click', cerrar);
    box.addEventListener('click', ev => { if (ev.target === box) cerrar(); });
    box.addEventListener('keydown', ev => {
      if (ev.key === 'Escape') { ev.preventDefault(); cerrar(); return; }
      if (ev.key !== 'Tab') return;
      const f = [...box.querySelectorAll('button')].filter(x => !x.hidden);
      if (ev.shiftKey && D.activeElement === f[0]) { ev.preventDefault(); f[f.length - 1].focus(); }
      else if (!ev.shiftKey && D.activeElement === f[f.length - 1]) { ev.preventDefault(); f[0].focus(); }
    });
    const abrir = b => { origen = b || null; paso = 0; resp = []; if (CMC.cerrarFiltros) CMC.cerrarFiltros(); box.hidden = false; D.documentElement.classList.add('sheet-on'); pinta(); };
    D.addEventListener('click', ev => { const b = ev.target.closest('[data-guia]'); if (b) { ev.preventDefault(); abrir(b); } });
    CMC.abrirGuia = abrir;
    if (/[?&]guia=1/.test(location.search)) setTimeout(() => abrir(), 300);
  };
})();
