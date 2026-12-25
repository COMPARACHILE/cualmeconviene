/* ¿Cuál me conviene? — El puma acompaña al cursor (25-12-2026). Sin dependencias; lo carga cmc.js cuando la página ya está quieta.
   Computador: camina detrás del mouse y reacciona a clics, rueda, arrastre, sacudidas y pausas. El cursor normal sigue visible.
   Celular: se asoma abajo a la izquierda después de bajar un poco, rueda con el dedo y ronronea si lo tocan.
   Nunca recibe clics en el computador, no aparece con "reducir movimiento" y se puede esconder desde el pie de página. */
(() => {
  if (window.__pumaCursor || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  window.__pumaCursor = true;
  const D = document, CLAVE = 'cmc-puma-cursor';
  const MOUSE = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const leer = () => { try { return localStorage.getItem(CLAVE) !== 'no'; } catch (_) { return true; } };
  const guardar = v => { try { localStorage.setItem(CLAVE, v ? 'si' : 'no'); } catch (_) {} };

  /* ---------- Dibujo ---------- */
  const T = '#CF8F40', TO = '#B27329', C = '#FBEFD8', N = '#1B1512';
  const at = (x, y, s, r = 0) => `<g transform="translate(${x} ${y}) rotate(${r})">${s}</g>`;
  const an = (c, s) => `<g class="${c}">${s}</g>`;
  const f = (d, c = T, w = 3) => `<path d="${d}" fill="${c}" stroke="${N}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"/>`;
  const l = (d, w = 2.6, c = N) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const el = (x, y, a, b, c) => `<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="${c}"/>`;
  const OJOS = {
    abiertos: el(-9, -2, 5.4, 6.2, '#fff') + el(11, -2, 5.4, 6.2, '#fff') + el(-7.6, -1.4, 3.7, 4.6, '#167F92') + el(12.4, -1.4, 3.7, 4.6, '#167F92') + el(-7.2, -1.2, 2, 2.8, N) + el(12.8, -1.2, 2, 2.8, N) + el(-6.4, -3, 1.2, 1.2, '#fff') + el(13.6, -3, 1.2, 1.2, '#fff') + l('M-15 -10q5 -4 10 -1M7 -11q5 -3 10 1', 3),
    felices: l('M-14 0q5 -7 10 0M6 0q5 -7 10 0', 3),
    dormidos: l('M-14 -2q5 5 10 0M6 -2q5 5 10 0', 3),
    mareados: el(-9, -2, 7, 7, '#fff') + el(11, -2, 7, 7, '#fff') + l('M-9 -2c0 -2 3 -2 3 0c0 4 -6 4 -6 0c0 -6 9 -6 9 0c0 3 -2 5 -4 5M11 -2c0 -2 3 -2 3 0c0 4 -6 4 -6 0c0 -6 9 -6 9 0c0 3 -2 5 -4 5', 1.8)
  };
  const cabeza = o => {
    const oreja = (x, r) => at(x, -19, f('M-10 7C-11 -5 -5 -14 0 -14S11 -5 10 7Z', N) + `<path d="M-4.5 5C-6 -3 -3 -7 0 -7S6 -3 4.5 5Z" fill="#EBC9A0"/>`, r);
    return oreja(-18, -24) + oreja(18, 24)
      + f('M0 -25C17 -25 27 -14 27 0C27 7 31 9 26 14C20 23 10 26 1 26S-19 23 -25 14C-30 9 -27 7 -27 0C-27 -14 -17 -25 0 -25Z')
      + `<path d="M1 5C10 3 19 9 18 15C15 22 8 24 1 24S-13 22 -16 15C-17 9 -8 3 1 5Z" fill="${C}"/>` + OJOS[o]
      + f('M-4 6.5Q1 4 6 6.5Q5 11.5 1 12Q-3 11.5 -4 6.5Z', '#DE6F72', 2) + l('M1 12v3M-6 16q4 4 7 -1q3 5 7 1', 2.2)
      + an('pc-bigote', l('M-20 10l-11 -2M-20 14l-10 3M22 10l11 -2M22 14l10 3', 1.5));
  };
  /* Cola: nace en 0,0 */
  const cola = (d, punta) => l(d, 12) + l(d, 6.5, T) + l(punta, 9);
  const COLA_ALTA = cola('M0 0C-14 -2 -20 -14 -15 -26S-20 -42 -25 -40', 'M-15.5 -33C-17 -41 -21 -42 -25 -40');
  const COLA_LADO = cola('M0 0C-14 6 -28 4 -30 -8S-22 -24 -17 -20', 'M-29 -15C-26 -23 -21 -23 -17 -20');
  const pata = (h = 22) => f(`M-6 -4L-6 ${h - 5}Q-7 ${h} -1 ${h}L6 ${h}Q10 ${h} 9 ${h - 4}Q8 ${h - 8} 6 ${h - 9}L6 -4`) + l(`M2.5 ${h - 1}v-3M6 ${h - 1}v-3`, 1.6);
  const brazo = `<g>${f('M-6 2C-8 -12 -8 -20 -7 -25C-6 -33 8 -33 8 -25C8 -18 7 -10 6 2')}${l('M-2 -29v4M3 -29v4', 1.6)}</g>`;
  const lupa = `${l('M0 0L0 -14', 6)}<circle cx="0" cy="-27" r="13" fill="#CDEFF5" stroke="${N}" stroke-width="4"/>${l('M4 -31q-4 -3 -7 0t3 4t3 4t-7 0M0.5 -35v16', 2.4, '#0F2A3A')}`;
  const estrella = (x, y, k) => at(x, y, an('pc-brilla ' + k, `<path d="M0 -7L2 -2L7 0L2 2L0 7L-2 2L-7 0L-2 -2Z" fill="#FFD84D" stroke="${N}" stroke-width="1.5"/>`));
  const corazon = (x, y, k) => at(x, y, an('pc-sube ' + k, `<path d="M0 6C-9 0 -7 -7 -3 -6Q-1 -6 0 -3Q1 -6 3 -6C7 -7 9 0 0 6Z" fill="#E4573D" stroke="${N}" stroke-width="1.5"/>`));
  const zeta = (x, y, s, k) => at(x, y, an('pc-sube ' + k, l(`M0 0h${s}l-${s} ${s}h${s}`, 2.6, '#0F2A3A')));

  const cuerpoSentado = f('M44 104C32 104 32 84 40 70C46 58 76 58 82 70C90 84 90 104 78 104Z') + `<path d="M50 76C54 66 68 66 72 76C75 88 72 101 61 101S47 88 50 76Z" fill="${C}"/>`;
  const pies = f('M36 106Q35 97 45 97Q55 97 55 106Z') + f('M67 106Q67 97 77 97Q87 97 86 106Z') + l('M43 105v-3M47.5 105v-3M75 105v-3M79.5 105v-3', 1.6);
  const colaSentada = k => at(38, 98, an(k || 'pc-cola', COLA_LADO));
  const manosAbajo = at(51, 80, pata(25)) + at(69, 80, pata(25));

  const POSES = {
    camina: at(33, 72, an('pc-cola', COLA_ALTA)) + at(45, 82, an('pc-p2', pata())) + at(80, 82, an('pc-p1', pata()))
      + f('M30 76C30 62 44 60 58 62C74 62 90 62 91 78C91 92 76 94 60 94S30 92 30 76Z') + `<path d="M40 87C52 91 68 91 82 86C78 92 70 92.5 60 92.5S44 92 40 87Z" fill="${C}"/>`
      + at(38, 84, an('pc-p1', pata())) + at(73, 84, an('pc-p2', pata())) + at(86, 48, an('pc-cab', cabeza('abiertos'))),
    sentado: colaSentada() + cuerpoSentado + pies + manosAbajo + at(61, 42, cabeza('abiertos')),
    espera: colaSentada('pc-cola pc-rapido') + cuerpoSentado + pies + manosAbajo + at(61, 42, an('pc-mira', cabeza('abiertos'))),
    clic: colaSentada() + cuerpoSentado + pies + at(68, 80, pata(25)) + at(61, 42, cabeza('abiertos')) + at(42, 80, an('pc-toca', at(0, 0, brazo, -28))),
    clicDer: colaSentada() + cuerpoSentado + pies + at(53, 80, pata(25)) + at(61, 42, cabeza('abiertos')) + at(80, 80, an('pc-toca', at(0, 0, brazo, 28))),
    lupa: colaSentada() + cuerpoSentado + pies + at(53, 80, pata(25)) + at(56, 42, cabeza('abiertos')) + at(79, 82, an('pc-entra', at(0, 0, f('M-6 2C-4 -6 2 -12 8 -14L16 -4C10 0 6 4 4 8Z') + at(16, -11, lupa + f('M-6 2C-7 -5 7 -5 6 2S-5 9 -6 2Z'), 8)))),
    feliz: an('pc-ronronea', colaSentada('pc-cola pc-rapido') + cuerpoSentado + pies + manosAbajo + at(61, 42, cabeza('felices'))) + corazon(24, 30, '') + corazon(100, 24, 'k2') + corazon(104, 52, 'k3'),
    estira: at(32, 62, an('pc-cola', COLA_ALTA)) + at(38, 80, pata(26)) + f('M24 68C24 52 42 52 54 62C70 74 88 82 94 92C96 102 78 102 66 98C48 92 24 90 24 68Z') + at(48, 80, pata(26))
      + f('M74 92L100 96Q110 97 109 102Q108 106 100 106L70 104Z') + l('M103 105v-3', 1.6) + at(82, 74, cabeza('felices')),
    bolita: `<g data-gira>${f('M60 34C82 34 98 50 98 70S82 106 60 106S22 90 22 70S38 34 60 34Z')}<path d="M60 98C44 98 34 86 34 76C46 88 74 90 86 74C86 88 76 98 60 98Z" fill="${C}"/>${at(60, 66, at(0, 0, `<g transform="scale(.82)">${cabeza('felices')}</g>`))}${l('M30 88C42 108 74 110 90 92', 12)}${l('M30 88C42 108 74 110 90 92', 6.5, T)}${l('M80 100Q86 97 90 92', 9)}</g>`,
    mareado: at(28, 92, cola('M0 0C-8 4 -14 2 -20 6', 'M-14 3Q-17 4 -20 6')) + an('pc-patalea', at(44, 82, pata(20), 170) + at(66, 82, pata(20), 190)) + f('M24 88C24 74 42 74 58 75C76 76 86 78 86 90C86 104 70 105 54 105S24 103 24 88Z')
      + `<path d="M36 80C48 77 66 78 76 82C70 88 46 88 36 80Z" fill="${C}"/>` + an('pc-patalea k2', at(38, 80, pata(18), 160) + at(72, 80, pata(18), 200)) + at(90, 82, cabeza('mareados'), 78) + estrella(74, 38, '') + estrella(94, 28, 'k2') + estrella(110, 42, 'k3'),
    duerme: f('M20 88C20 68 42 64 62 66C88 68 102 78 102 92C102 106 84 106 60 106S20 106 20 88Z') + at(74, 82, an('pc-respira', cabeza('dormidos')), 6) + l('M26 98C36 110 58 108 68 104', 12) + l('M26 98C36 110 58 108 68 104', 6.5, T) + l('M59 106.5Q64 106 68 104', 9)
      + zeta(92, 40, 8, '') + zeta(104, 24, 11, 'k2')
  };
  /* Borde blanco de sticker: la misma figura, gruesa y blanca, detrás (sin filtros, para que sea liviano) */
  const svg = p => `<svg viewBox="0 0 120 112" aria-hidden="true"><g class="pc-borde">${POSES[p]}</g>${POSES[p]}</svg>`;

  const css = `
.pc { position: fixed; left: 0; top: 0; z-index: 39; width: 74px; height: 69px; margin: 0; padding: 0; border: 0; background: none; pointer-events: none; opacity: 0; transition: opacity 200ms ease-out; contain: layout style; user-select: none; -webkit-user-select: none; -webkit-tap-highlight-color: transparent; }
.pc.ve { opacity: 1; }
.pc-in { width: 100%; height: 100%; }
.pc svg { display: block; width: 100%; height: 100%; overflow: visible; }
.pc-borde * { stroke: #fff !important; fill: #fff !important; stroke-width: 11px !important; }
.pc-borde path[fill="none"] { fill: none !important; stroke-width: 19px !important; }
.pc-borde .pc-bigote { display: none; }
.pc-borde .pc-sube path, .pc-borde .pc-brilla path { stroke-width: 6px !important; }
.pc::before { content: ""; position: absolute; left: 20%; right: 16%; bottom: 0; height: 7px; border-radius: 50%; background: rgba(8, 20, 30, .2); }
.pc-dice { position: absolute; left: 50%; bottom: calc(100% + 4px); transform: translateX(-50%); white-space: nowrap; padding: 5px 10px; border-radius: 12px 12px 12px 3px; background: #FFD84D; color: #2A2100; font: 700 13px/1.2 var(--f-body, system-ui, sans-serif); }
.pc-dice:empty { display: none; }
.pc-p1 { animation: pcPaso 340ms ease-in-out infinite alternate; } .pc-p2 { animation: pcPaso 340ms ease-in-out infinite alternate-reverse; }
.pc-cab { animation: pcCab 340ms ease-in-out infinite alternate; }
.pc-cola { animation: pcCola 700ms ease-in-out 4 alternate; } .pc-cola.pc-rapido { animation: pcCola 260ms ease-in-out 24 alternate; }
.pc-toca { animation: pcToca 150ms ease-out 2 alternate; } .pc-entra { animation: pcEntra 180ms ease-out both; }
.pc-mira { animation: pcMira 700ms ease-in-out 8 alternate; }
.pc-ronronea { animation: pcRonr 90ms linear 24 alternate; } .pc-patalea { animation: pcPat 180ms ease-in-out 12 alternate; } .pc-patalea.k2 { animation-direction: alternate-reverse; }
.pc-respira { animation: pcResp 1400ms ease-in-out 6 alternate; }
.pc-sube { animation: pcSube 1200ms ease-out 3 both; } .pc-brilla { animation: pcBrilla 400ms ease-in-out 6 alternate both; } .k2 { animation-delay: 250ms; } .k3 { animation-delay: 500ms; }
@keyframes pcPaso { from { transform: rotate(-24deg); } to { transform: rotate(24deg); } }
@keyframes pcCab { from { transform: translateY(-1.5px); } to { transform: translateY(1.5px); } }
@keyframes pcCola { from { transform: rotate(-7deg); } to { transform: rotate(9deg); } }
@keyframes pcToca { from { transform: none; } to { transform: translateY(5px) rotate(-14deg); } }
@keyframes pcEntra { from { transform: translateY(12px) rotate(24deg); } to { transform: none; } }
@keyframes pcMira { from { transform: rotate(-4deg); } to { transform: rotate(5deg); } }
@keyframes pcRonr { from { transform: translateX(-1.2px); } to { transform: translateX(1.2px); } }
@keyframes pcPat { from { transform: translateX(-2px) ; } to { transform: translateX(2px); } }
@keyframes pcResp { from { transform: none; } to { transform: translateY(2px); } }
@keyframes pcSube { from { opacity: 0; transform: translateY(8px); } 40% { opacity: 1; } to { opacity: 0; transform: translateY(-10px); } }
@keyframes pcBrilla { from { transform: scale(.6); } to { transform: scale(1.1); } }
.pc.movil { left: max(10px, env(safe-area-inset-left, 0px)); top: auto; bottom: calc(12px + env(safe-area-inset-bottom, 0px)); width: 62px; height: 58px; transition: opacity 200ms ease-out, transform 200ms ease-out; cursor: pointer; }
.pc.movil.ve { pointer-events: auto; }
.pc.movil .pc-dice { left: 0; transform: none; }
.pc-no { position: fixed; z-index: 40; left: calc(max(10px, env(safe-area-inset-left, 0px)) + 70px); bottom: calc(14px + env(safe-area-inset-bottom, 0px)); min-height: 44px; padding: 0 16px; border: 1px solid rgba(255, 255, 255, .25); border-radius: 999px; background: #0F2A3A; color: #fff; font: 700 14px/1 var(--f-body, system-ui, sans-serif); cursor: pointer; }
.pc-no[hidden] { display: none; }
.pc-pie { min-height: 32px; padding: 0; border: 0; background: none; color: inherit; font: inherit; text-decoration: underline; text-underline-offset: 3px; cursor: pointer; }
@media print { .pc, .pc-no { display: none; } }`;

  let caja, dentro, dice, pose = '', mira = 1, ocupado = 0, activo = false, giro = 0;
  const ahora = () => performance.now();
  const ver = v => caja.classList.toggle('ve', v);
  const poner = (p, dur = 0) => {
    if (p !== pose) { pose = p; dentro.innerHTML = svg(p); }
    if (dur) { ocupado = ahora() + dur; clearTimeout(poner.t); poner.t = setTimeout(reposo, dur + 20); }
  };
  const decir = (t, ms = 1600) => { dice.textContent = t; clearTimeout(decir.t); decir.t = setTimeout(() => { dice.textContent = ''; }, ms); };
  const libre = () => ahora() > ocupado;
  let tSueno = 0;
  const reposo = () => {
    if (!activo || !libre()) return;
    poner('sentado');
    clearTimeout(tSueno); tSueno = setTimeout(() => { if (activo && libre()) poner('duerme'); }, 5000);
  };
  const rodar = dy => {
    if (!libre() && pose !== 'bolita') return;
    poner('bolita', 260);
    giro += dy * 0.9;
    dentro.querySelectorAll('[data-gira]').forEach(g => g.setAttribute('transform', `rotate(${giro % 360} 60 70)`));
  };
  /* Al ir a otra página del sitio, espera sentado moviendo la cola */
  const alNavegar = e => {
    const a = e.target.closest && e.target.closest('a[href]');
    if (a && !a.target && a.origin === location.origin && (a.pathname !== location.pathname || a.search !== location.search) && !e.defaultPrevented && !e.metaKey && !e.ctrlKey && !e.shiftKey) poner('espera', 6000);
    else if (e.target.closest && e.target.closest('.cupon')) { poner('feliz', 1800); decir('¡Cupón copiado!'); }
  };
  let ultY = scrollY;
  const alBajar = () => { const d = scrollY - ultY; ultY = scrollY; if (activo && d) rodar(d); };

  /* ---------- Computador ---------- */
  let mx = 0, my = 0, x = 0, y = 0, raf = 0, antes = 0, visto = false, escribiendo = false;
  let sx = 0, dir = 0, vueltas = [], presion = null;
  const DX = 16, DY = 20;
  /* Lugares donde puede ponerse alrededor del mouse: abajo a la derecha, abajo a la izquierda, arriba a la derecha, arriba a la izquierda */
  const lugar = i => [i % 2 ? mx - DX - 74 : mx + DX, i > 1 ? my - DY - 60 : my + DY];
  const cabe = ([a, b]) => a >= 0 && b >= 0 && a + 74 <= innerWidth && b + 69 <= innerHeight;
  const OCUPADO = 'button, input, select, textarea, label, summary, .cta, .c3-ir, .offer, .cupon, .price, .oprice, .precio, .t4price';
  const estorba = ([a, b]) => [[8, 12], [66, 12], [37, 36], [8, 62], [66, 62]].some(([i, j]) => { const o = D.elementFromPoint(a + i, b + j); return o && o.closest(OCUPADO); });
  let lado = 0;
  const meta = () => {
    // Se queda dentro de la pantalla: cerca de un borde se cambia de lado
    const p = lugar(lado);
    if (cabe(p)) return p;
    return [0, 1, 2, 3].map(lugar).find(cabe) || p;
  };
  /* Cuando el mouse se detiene, busca un lado donde no tape botones ni precios */
  const elegirLado = () => {
    const ops = [0, 1, 2, 3].filter(i => cabe(lugar(i)));
    const bueno = ops.find(i => !estorba(lugar(i)));
    const nuevo = bueno === undefined ? ops[0] || 0 : bueno;
    if (nuevo !== lado) { lado = nuevo; mover(); }
  };
  const pintar = () => { caja.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`; };
  const girar = v => { if (Math.abs(v) > 2 && Math.sign(v) !== mira) { mira = Math.sign(v); dentro.style.transform = mira < 0 ? 'scaleX(-1)' : ''; } };
  const paso = t => {
    const dt = Math.min(50, t - antes || 16); antes = t;
    const [tx, ty] = meta(), k = 1 - Math.exp(-dt / 95), dx = tx - x, dy = ty - y;
    x += dx * k; y += dy * k; pintar();
    const lejos = Math.hypot(dx, dy);
    if (lejos > 14 && libre()) { clearTimeout(tSueno); girar(dx); poner('camina'); }
    if (lejos > 0.6) { raf = requestAnimationFrame(paso); return; }
    raf = 0;
    if (libre()) { if (sobrePrecio) poner('lupa'); else reposo(); }
  };
  const mover = () => { if (!raf && activo) { antes = ahora(); raf = requestAnimationFrame(paso); } };
  let sobrePrecio = false;
  const PRECIO = '.c3-precio, .precio, .price, .oprice, .t4price';
  const TAPA = 'dialog[open], .guia, .filt.sheet, .fb';
  const alMover = e => {
    if (e.pointerType === 'touch' || !activo) return;
    mx = e.clientX; my = e.clientY;
    const o = e.target.closest ? e.target : D.body;
    const tapado = escribiendo || !!o.closest(TAPA);
    if (!visto) { visto = true; [x, y] = meta(); pintar(); reposo(); }
    ver(!tapado);
    const p = !!o.closest(PRECIO);
    if (p !== sobrePrecio) { sobrePrecio = p; if (!p && pose === 'lupa') reposo(); }
    // Sacudida: varios cambios de dirección seguidos. Suave ronronea, fuerte se marea.
    const t = ahora(), d = e.clientX - sx;
    if (Math.abs(d) > 14) {
      const s = Math.sign(d);
      if (dir && s !== dir) { vueltas.push(t); vueltas = vueltas.filter(v => t - v < 900); }
      dir = s; sx = e.clientX;
      if (vueltas.length >= 4 && pose !== 'feliz' && pose !== 'mareado') {
        const cada = (t - vueltas[0]) / (vueltas.length - 1);
        vueltas = [];
        poner(cada < 125 ? 'mareado' : 'feliz', 2200);
      }
    }
    if (presion && Math.hypot(e.clientX - presion[0], e.clientY - presion[1]) > 12 && (libre() || pose === 'clic')) poner('estira', 300);
    clearTimeout(elegirLado.t); elegirLado.t = setTimeout(elegirLado, 120);
    mover();
  };
  const iniciarMouse = () => {
    addEventListener('pointermove', alMover, { passive: true });
    addEventListener('pointerdown', e => {
      if (!activo || e.pointerType === 'touch') return;
      if (e.button === 0) presion = [e.clientX, e.clientY];
      poner(e.button === 2 ? 'clicDer' : e.button === 1 ? 'feliz' : 'clic', e.button === 1 ? 900 : 420);
    }, { passive: true });
    ['pointerup', 'pointercancel', 'dragend'].forEach(n => addEventListener(n, () => { presion = null; }, { passive: true }));
    D.documentElement.addEventListener('pointerleave', () => { if (pose === 'clicDer') return; visto = false; ver(false); });
    // Mientras la persona escribe se aparta
    addEventListener('keydown', e => { if (activo && e.target.matches && e.target.matches('input, textarea')) { escribiendo = true; ver(false); } });
    addEventListener('pointermove', () => { escribiendo = false; }, { passive: true, capture: true });
  };

  /* ---------- Celular ---------- */
  let btnNo;
  const acomodar = () => {
    if (!activo) return;
    // Aparece después de bajar un poco (arriba ya está el puma de la portada) y se sube si hay una barra abajo
    let alto = 0;
    D.querySelectorAll('.tray, .jump').forEach(b => { const r = b.getBoundingClientRect(); if (r.height && getComputedStyle(b).visibility !== 'hidden' && r.top < innerHeight && r.bottom > innerHeight - 40) alto = Math.max(alto, innerHeight - r.top); });
    const tapado = !!D.querySelector('dialog[open], .guia:not([hidden]), .filt.sheet.open, .fb:not([hidden])');
    caja.style.transform = btnNo.style.transform = alto ? `translateY(-${Math.round(alto)}px)` : '';
    const v = scrollY > innerHeight * 0.6 && !tapado;
    ver(v); caja.tabIndex = v ? 0 : -1; if (!v) btnNo.hidden = true;
  };
  const iniciarTactil = () => {
    let t;
    addEventListener('scroll', () => { clearTimeout(t); t = setTimeout(acomodar, 120); if (!caja.classList.contains('ve')) acomodar(); }, { passive: true });
    addEventListener('click', e => { if (!activo) return; setTimeout(acomodar, 60); if (!caja.contains(e.target) && libre()) poner('clic', 420); }, { passive: true });
    caja.addEventListener('click', () => {
      poner('feliz', 2200); decir('Prrr…'); btnNo.hidden = false;
      clearTimeout(btnNo.t); btnNo.t = setTimeout(() => { btnNo.hidden = true; }, 4000);
    });
    btnNo.addEventListener('click', () => { btnNo.hidden = true; cambiar(false); });
  };

  /* ---------- Encender, apagar y opción en el pie de página ---------- */
  let btnPie;
  const cambiar = v => {
    activo = v; guardar(v);
    if (btnPie) btnPie.textContent = v ? 'Esconder al puma que te sigue' : 'Mostrar al puma que te sigue';
    if (!v) { ver(false); visto = false; clearTimeout(tSueno); return; }
    if (MOUSE) return;
    acomodar(); reposo();
  };
  const arrancar = () => {
    const st = D.createElement('style'); st.textContent = css; D.head.append(st);
    caja = D.createElement(MOUSE ? 'div' : 'button');
    caja.className = 'pc' + (MOUSE ? '' : ' movil');
    if (MOUSE) caja.setAttribute('aria-hidden', 'true'); else { caja.type = 'button'; caja.setAttribute('aria-label', 'Acariciar al puma'); }
    dentro = D.createElement('div'); dentro.className = 'pc-in';
    dice = D.createElement('span'); dice.className = 'pc-dice';
    caja.append(dentro, dice); D.body.append(caja);
    if (!MOUSE) { btnNo = D.createElement('button'); btnNo.type = 'button'; btnNo.className = 'pc-no'; btnNo.hidden = true; btnNo.textContent = 'Esconder al puma'; D.body.append(btnNo); }
    const pie = D.querySelector('footer');
    if (pie) {
      const uls = pie.querySelectorAll('ul'), ul = uls[uls.length - 1];
      btnPie = D.createElement('button'); btnPie.type = 'button'; btnPie.className = 'pc-pie';
      btnPie.addEventListener('click', () => cambiar(!activo));
      if (ul) { const li = D.createElement('li'); li.append(btnPie); ul.append(li); } else (pie.querySelector('.wrap') || pie).append(btnPie);
    }
    poner('sentado');
    addEventListener('scroll', alBajar, { passive: true });
    addEventListener('click', e => { if (activo) alNavegar(e); });
    addEventListener('pageshow', e => { if (e.persisted) { ocupado = 0; reposo(); } });
    if (MOUSE) iniciarMouse(); else iniciarTactil();
    const v = leer(); activo = v; btnPie && (btnPie.textContent = v ? 'Esconder al puma que te sigue' : 'Mostrar al puma que te sigue');
    if (v && !MOUSE) { acomodar(); reposo(); }
  };
  window.__pumaPoses = { POSES, svg };
  arrancar();
})();
