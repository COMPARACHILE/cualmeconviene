#!/usr/bin/env python3
"""Actualización de precios de ¿Cuál me conviene? (notebooks, celulares, tablets, televisores, consolas, lavadoras,
aspiradoras, batidoras, cafeteras, freidoras de aire y aires acondicionados; incluye las tiendas oficiales de cada marca).

  python3 herramientas/precios.py lista
      Muestra, por tienda, qué abrir y qué rutas leer con herramientas/leer_precios.js.

  python3 herramientas/precios.py rutas
      Escribe herramientas/rutas.json ({tienda: [rutas]}, en el mismo orden que "lista"), para leerlo
      desde la pestaña de la tienda: fetch('https://raw.githubusercontent.com/COMPARACHILE/cualmeconviene/main/herramientas/rutas.json').
      El flujo de GitHub lo rehace solo cada vez que cambian los equipos.

  python3 herramientas/precios.py aplicar resultados/
      Lee los archivos <tienda>.json de esa carpeta (lo que devolvió leer_precios.js), o <tienda>.txt
      con solo lo que cambió (lo que devuelve cambios() de leer_precios.js),
      actualiza precios, notas y fechas, y muestra el resumen, con los equipos que hoy
      marcan su precio más bajo desde que los seguimos (mínimos históricos).
      Si hay <tienda>.cup (JOB.cupones de correr.js), actualiza también los cupones de esa tienda.

  python3 herramientas/precios.py minimos
      Solo la lista de mínimos históricos con los precios que están en las páginas.
"""
import json, re, sys, os, glob, datetime
from urllib.parse import urlparse

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
NB, PH = os.path.join(RAIZ, 'notebooks.html'), os.path.join(RAIZ, 'celulares.html')
LISTADOS = {
    'claro': 'https://tienda.clarochile.cl/CategoryDisplay?ddkey=ProductListingView&fromPage=catalogEntryList&facet_2=ads_f12001_ntk_cs%253A%2522itemShow%2522&facet_1=ads_f11503_ntk_cs%253A%2522Liberados%2522&urlRequestType=Base&categoryId=3074457345616686668&catalogId=10052&resultType=products&showResultsPage=true&pageView=grid&beginIndex=0&pageSize=200&facetName_2=itemShow&facetName_1=Liberados&langId=-5&storeId=10151',
    'wom': 'https://store.wom.cl/equipos/?modalidad-de-compra=prepago',
}
PORTADAS = {'falabella': 'https://www.falabella.com/falabella-cl', 'paris': 'https://www.paris.cl/', 'ripley': 'https://simple.ripley.cl/',
            'entel': 'https://miportal.entel.cl/personas/catalogo/celulares', 'movistar': 'https://catalogo.movistar.cl/tienda/',
            'samsung': 'https://www.samsung.com/cl/', 'lg': 'https://www.lg.com/cl/', 'xiaomi': 'https://www.mi.com/cl/',
            'apple': 'https://www.apple.com/cl/shop', 'hp': 'https://www.hp.com/cl-es/shop/', 'nespresso': 'https://www.nespresso.com/cl/es',
            'dolcegusto': 'https://www.dolce-gusto.cl/', 'sodimac': 'https://www.sodimac.cl/sodimac-cl', 'easy': 'https://www.easy.cl/', 'sindelen': 'https://www.sindelen.cl/',
            'croxatto': 'https://www.croxatto.com/',
            'ahumada': 'https://www.farmaciasahumada.cl/', 'salcobrand': 'https://salcobrand.cl/', 'cruzverde': 'https://www.cruzverde.cl/',
            'isdin': 'https://www.isdin.com/cl', 'petrizzio': 'https://petrizzio.cl/'}
# Tiendas oficiales de cada marca (26-10-2026). fichas.py escribe assets/oficiales.js con esto y todas las páginas lo cargan.
OFICIALES = {
    'samsung': {'name': 'Tienda Samsung', 'color': '#1428A0', 't': 'tienda'},
    'lg': {'name': 'Tienda LG', 'color': '#A50034', 't': 'tienda'},
    'xiaomi': {'name': 'Tienda Xiaomi', 'color': '#FF6900', 't': 'tienda'},
    'apple': {'name': 'Apple Store', 'color': '#555', 't': 'tienda'},
    'hp': {'name': 'Tienda HP', 'color': '#0096D6', 't': 'tienda'},
    'nespresso': {'name': 'Nespresso', 'color': '#8C6A4A', 't': 'tienda'},
    'dolcegusto': {'name': 'Dolce Gusto', 'color': '#B5121B', 't': 'tienda'},
    # Tiendas de hogar agregadas el 04-11-2026 (no son tiendas oficiales de una marca, pero comparten este mecanismo de nombre y color)
    'sodimac': {'name': 'Sodimac', 'color': '#E8A200', 't': 'tienda'},
    'easy': {'name': 'Easy', 'color': '#D6001C', 't': 'tienda'},
    'sindelen': {'name': 'Tienda Sindelen', 'color': '#C8102E', 't': 'tienda'},
    # 16-12-2026: web de la marca de Andrés Croxatto (perfumes). Vende desde España con envío e impuestos a Chile incluidos; el precio en CLP lo da la web al abrirla desde Chile.
    'croxatto': {'name': 'Croxatto (web de la marca)', 'color': '#1A1A1A', 't': 'tienda'},
    # 26-12-2026: farmacias y tiendas de marca de Dermocosmética
    'ahumada': {'name': 'Farmacias Ahumada', 'color': '#E4002B', 't': 'tienda'},
    'salcobrand': {'name': 'Salcobrand', 'color': '#0055A5', 't': 'tienda'},
    'cruzverde': {'name': 'Cruz Verde', 'color': '#00953A', 't': 'tienda'},
    'isdin': {'name': 'Tienda ISDIN', 'color': '#D0021B', 't': 'tienda'},
    'petrizzio': {'name': 'Tienda Petrizzio', 'color': '#C2187A', 't': 'tienda'},
}
# Sin stock o ficha borrada: la oferta se oculta en la página (x:1) hasta que vuelva
AGOTADO = {'sin stock', 'error 404', 'error 410'}
NOTA_ESTANDAR = re.compile(r'^(Con tarjeta CMR|Precio Internet|Con Tarjeta Cencosud|Con tarjeta Ripley|Transferencia o débito|Con transferencia o débito|Modalidad Prepago)')


# Categorías nuevas: mismo formato que celulares (lista JSON en una línea, "const EQUIPOS = [...];")
EXTRA = {'tb': ('tablets.html', 'tablet'), 'tv': ('televisores.html', 'televisor'), 'cs': ('consolas.html', 'consola'),
         'lv': ('lavadoras.html', 'lavadora'), 'as': ('aspiradoras.html', 'aspiradora'), 'bt': ('batidoras.html', 'batidora'),
         'cf': ('cafeteras.html', 'cafetera'), 'fr': ('freidoras-de-aire.html', 'freidora'), 'ac': ('aires-acondicionados.html', 'aire-acondicionado'),
         'ck': ('cocinas-y-encimeras.html', 'cocina'), 'hm': ('hornos-y-microondas.html', 'horno'),
         'co': ('colchones.html', 'colchon'), 'pf': ('perfumes.html', 'perfume'),
         'dc': ('dermocosmetica.html', 'dermocosmetico')}


def cargar_extra():
    """{k: (html, (inicio, fin), lista)} de las categorías con "const EQUIPOS = [...]" (solo las que existen)."""
    out = {}
    for k, (archivo, _) in EXTRA.items():
        ruta_a = os.path.join(RAIZ, archivo)
        if not os.path.exists(ruta_a):
            continue
        h = open(ruta_a, encoding='utf-8').read()
        s = h.index('const EQUIPOS = ') + len('const EQUIPOS = '); e = h.index(';\n', s)
        out[k] = (h, (s, e), json.loads(h[s:e]))
    return out


def cargar():
    nb_h = open(NB, encoding='utf-8').read()
    s = nb_h.index('const NOTEBOOKS = [') + len('const NOTEBOOKS = '); e = nb_h.index('\n];', s) + 2
    ph_h = open(PH, encoding='utf-8').read()
    s2 = ph_h.index('const PHONES = ') + len('const PHONES = '); e2 = ph_h.index(';\n', s2)
    return nb_h, (s, e), json.loads(nb_h[s:e]), ph_h, (s2, e2), json.loads(ph_h[s2:e2])


def ruta(o):
    u = urlparse(o['url'])
    if o['s'] == 'pcfactory':
        return '/producto/' + u.path.split('/producto/')[1].split('-')[0]
    if o['s'] in ('xiaomi', 'apple') and u.query:
        return u.path + '?' + u.query  # la versión va en la ruta: ?gb=256 (Xiaomi) o ?m=iPhone 18 Pro 256GB (Apple)
    return u.path


def nombres_por_tienda():
    """{tienda: {ruta: nombre del equipo}}: leer.mjs lo usa para buscar en la tienda un enlace nuevo cuando la ficha ya no existe."""
    _, _, nbs, _, _, phs = cargar()
    out = {}
    grupos = [('notebook', nbs), ('celular', phs)] + [(EXTRA[k][1], l) for k, (_, _, l) in cargar_extra().items()]
    for g, lst in grupos:
        for eq in lst:
            n = eq['name'] + (f" {eq['gb']}GB" if g in ('celular', 'tablet') and eq.get('gb') else '')
            for o in eq['offers']:
                out.setdefault(o['s'], {}).setdefault(ruta(o), n)
    return out


def reemplazar_enlaces(carpeta, grupos):
    """<tienda>.nuevas (lo deja leer.mjs): [[ruta vieja, url nueva, texto encontrado], ...] para fichas que ya no existen (error 404).
    Cambia la url de esas ofertas; quedan ocultas hasta que la próxima lectura traiga el precio de la ficha nueva."""
    out = []
    for f in sorted(glob.glob(os.path.join(carpeta, '*.nuevas'))):
        t = os.path.basename(f)[:-7]
        for vieja, nueva, texto in json.load(open(f, encoding='utf-8')):
            for _, lst in grupos:
                for eq in lst:
                    for o in eq['offers']:
                        if o['s'] == t and ruta(o) == vieja and o['url'] != nueva:
                            o['url'] = nueva; o['x'] = 1
                            out.append(f"{eq['name']} · {t}: enlace nuevo {nueva}")
    return out


def rutas_por_tienda():
    _, _, nbs, _, _, phs = cargar()
    por = {}
    for eq in nbs + phs + [x for _, _, l in cargar_extra().values() for x in l]:
        for o in eq['offers']:
            por.setdefault(o['s'], set()).add(ruta(o))
    return {t: sorted(rs) for t, rs in por.items()}


def lista():
    for t, rs in sorted(rutas_por_tienda().items()):
        if t == 'pcfactory':
            # La búsqueda pagina y repite equipos entre páginas: se lee en tandas de 48 (caben en una página)
            ids = [r.split('/')[-1] for r in rs]
            for n, k in enumerate(range(0, len(ids), 48), 1):
                print(f'## pcfactory-{n} · abrir https://www.pcfactory.cl/busqueda?productos={",".join(ids[k:k + 48])}&size=60 · luego leerListado("pcfactory", RUTAS) · guardar como pcfactory-{n}.json')
        elif t == 'entel':
            print(f'## entel · abrir {PORTADAS[t]} · luego await leerEntel(RUTAS)')
        elif t == 'wom':
            print(f'## wom · abrir {LISTADOS[t]} · luego await leerWom(RUTAS)')
        elif t in LISTADOS:
            print(f'## {t} · abrir {LISTADOS[t]} · bajar hasta el final · luego leerListado("{t}", RUTAS)')
        else:
            print(f'## {t} · abrir {PORTADAS[t]} · luego await leer("{t}", RUTAS)')
        print(f'RUTAS ({len(rs)}) =', json.dumps(rs, ensure_ascii=False, separators=(',', ':')))


def nota(t, c, x):
    """Nota estándar según la tienda. None = no tocar la nota."""
    if t == 'falabella': return 'Con tarjeta CMR' if c else 'Precio Internet'
    if t == 'paris': return 'Con Tarjeta Cencosud Scotiabank' if c else ''
    if t == 'ripley': return ('Con tarjeta Ripley · sin tarjeta $' + f'{x:,}'.replace(',', '.')) if c and x else 'Precio Internet'
    if t == 'sodimac': return 'Con tarjeta CMR' if c else 'Precio Internet'
    if t == 'easy': return ('Con Tarjeta Cencosud · sin tarjeta $' + f'{x:,}'.replace(',', '.')) if c and x else ''
    if t == 'pcfactory': return ('Transferencia o débito · otros medios $' + f'{x:,}'.replace(',', '.')) if x else None
    return None


def aplicar_cupones(carpeta, grupos, RT):
    """Pone el cupón vigente en cada oferta (o['cup']) y quita los vencidos.
    <tienda>.cup trae lo leído: g = {"código|etiqueta|vence": {i: precio sin tarjeta}} (el cupón viene en la ficha)
    y t = {etiqueta: [i...]} con b = {i: precio sin tarjeta} (Paris: herramientas/cupones.json dice qué cupón es
    cada etiqueta). Si la etiqueta no trae el porcentaje, vale el número final del código: CUPON10 = 10%, TV20 = 20%.
    El descuento se calcula sobre el precio sin tarjeta (en el carro de Paris CUPON10 y TV10 dieron eso, y el total
    es el mismo con cualquier medio de pago). Una tienda sin .cup conserva sus cupones hasta que venzan.
    Devuelve las líneas del resumen."""
    ruta_c = os.path.join(RAIZ, 'herramientas', 'cupones.json')
    conocidos = json.load(open(ruta_c, encoding='utf-8')) if os.path.exists(ruta_c) else {}
    ahora = datetime.datetime.now(datetime.timezone.utc)
    vence = lambda v: datetime.datetime.fromisoformat(v.replace('Z', '+00:00'))
    por, leidas, sin_dato, vencidos = {}, set(), {}, set()
    for f in sorted(glob.glob(os.path.join(carpeta, '*.cup'))):
        t = os.path.basename(f)[:-4]
        leidas.add(t)
        d = json.load(open(f, encoding='utf-8'))
        bases = d.get('b', {})
        for clave, filas in d.get('g', {}).items():
            c, l, v = clave.split('|', 2)
            for i, base in filas.items():
                por[(t, RT[t][int(i)])] = {'c': c, 'l': l, 'v': v, 'b': base}
        for tag, idx in d.get('t', {}).items():
            k = conocidos.get(t, {}).get(tag)
            if k is None:
                sin_dato[f'{t}: {tag}'] = len(idx)
            elif k.get('c') and vence(k['v']) <= ahora:
                vencidos.add(f"{k['c']} ({t}: {tag})")
            elif k.get('c'):
                for i in idx:
                    por.setdefault((t, RT[t][i]), {**k, 'b': bases.get(str(i))})
    cuenta = {}
    for _, lst in grupos:
        for eq in lst:
            for o in eq['offers']:
                if o['s'] in leidas:
                    q = por.get((o['s'], ruta(o)))
                    o.pop('cup', None)
                    if q:
                        cup = {'c': q['c'], 'l': q.get('l') or 'Cupón', 'v': q['v']}
                        if q.get('app'): cup['app'] = 1
                        if q.get('sf'): cup['sf'] = 1  # la tienda no informa el vencimiento: v es solo el límite interno
                        pct = re.search(r'(\d+)\s*%', cup['l']) or re.search(r'(?<!\d)(\d{1,2})$', q['c'])
                        # Cupón de monto fijo (28-12-2026): Falabella lo rotula "Cupón 300K" = $300.000 menos (SIGNATURE27 no es 27%)
                        fijo = re.search(r'(\d+)\s*K\b', cup['l'])
                        dcto = int(pct.group(1)) if pct and not fijo else 0
                        base = q.get('b') or o.get('p')
                        if fijo and base and 0 < base - int(fijo.group(1)) * 1000 < o['p']:
                            cup['pc'] = base - int(fijo.group(1)) * 1000
                        if 0 < dcto < 100:
                            if '%' not in cup['l']: cup['l'] = f'Cupón {dcto}%'
                            if base and round(base * (100 - dcto) / 100) < o['p']:
                                cup['pc'] = round(base * (100 - dcto) / 100)
                        o['cup'] = cup
                if o.get('cup') and vence(o['cup']['v']) <= ahora:
                    vencidos.add(o['cup']['c'])
                    o.pop('cup')
                if o.get('cup') and not o.get('x'):
                    cuenta[o['cup']['c']] = cuenta.get(o['cup']['c'], 0) + 1
    out = ['Cupones vigentes: ' + (', '.join(f'{c} ({n} ofertas)' for c, n in sorted(cuenta.items())) or 'ninguno')]
    if vencidos: out.append('Cupones vencidos, abrir una ficha y actualizar herramientas/cupones.json: ' + ', '.join(sorted(vencidos)))
    if sin_dato: out.append('Etiquetas sin dato, abrir una ficha y anotarlas en herramientas/cupones.json: ' + ', '.join(f'{k} ({n})' for k, n in sorted(sin_dato.items())))
    return out


def aplicar(carpeta):
    nb_h, (s, e), nbs, ph_h, (s2, e2), phs = cargar()
    extra = cargar_extra()
    res, RT = {}, rutas_por_tienda()
    for f in sorted(glob.glob(os.path.join(carpeta, '*.json'))):
        t = os.path.basename(f)[:-5].split('-')[0]  # pcfactory-1.json, pcfactory-2.json... = pcfactory
        for i, p, c, x, *l in json.load(open(f, encoding='utf-8')):  # l: precio de lista que tacha la tienda (opcional)
            u = RT[t][i]
            if not p and res.get((t, u), {}).get('p'):
                continue  # otra tanda ya trajo el precio
            res[(t, u)] = {'e': x or 'sin precio'} if not p else {'p': p, 'c': c, 'n': nota(t, c, x), 'l': l[0] if l else 0}
    # <tienda>.txt: solo lo que cambió, como lo devuelve cambios() de leer_precios.js ("i:precio:c:extra;" o "i:E:motivo;").
    # Las rutas que no aparecen se leyeron y siguen igual que en la página.
    for f in sorted(glob.glob(os.path.join(carpeta, '*.txt'))):
        t = os.path.basename(f)[:-4].split('-')[0]
        for u in RT[t]:
            res.setdefault((t, u), {'igual': 1})
        for parte in [x for x in open(f, encoding='utf-8').read().replace('\n', '').split(';') if x.strip()]:
            i, a, *r = parte.strip().split(':')
            u = RT[t][int(i)]
            res[(t, u)] = {'e': ':'.join(r) or 'sin precio'} if a == 'E' else {'p': int(a), 'c': int(r[0]), 'n': nota(t, int(r[0]), int(r[1]))}
    hoy = datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=-3))).strftime('%d-%m-%Y')
    cambios, bajos, sin, ocultos = [], [], [], []
    grupos = [('notebook', nbs), ('celular', phs)] + [(EXTRA[k][1], l) for k, (_, _, l) in extra.items()]
    for grupo, lst in grupos:
        for eq in lst:
            nombre = eq['name'] + (f" {eq['gb']} GB" if grupo in ('celular', 'tablet') else '')
            for o in eq['offers']:
                r = res.get((o['s'], ruta(o)))
                if r is None:
                    sin.append(f"{nombre} · {o['s']}: no apareció en la lectura"); continue
                if r.get('igual'):
                    continue
                if r.get('e') in AGOTADO:
                    o['x'] = 1; ocultos.append(f"{nombre} · {o['s']}: {r['e']}"); continue
                if r.get('e') or not r.get('p'):
                    sin.append(f"{nombre} · {o['s']}: {r.get('e', 'sin precio')}"); continue
                o.pop('x', None)
                nuevo, viejo = int(r['p']), o['p']
                if nuevo != viejo:
                    cambios.append((abs(nuevo - viejo), f"{nombre} · {o['s']}: {viejo:,} → {nuevo:,}".replace(',', '.')))
                    otros = sorted(x['p'] for x in eq['offers'] if x is not o and not x.get('x') and x.get('p'))
                    med = otros[len(otros) // 2] if otros else None
                    motivo = []
                    if nuevo <= viejo * 0.75: motivo.append(f"bajó {round((1 - nuevo / viejo) * 100)}%")
                    if med and nuevo < med * 0.7: motivo.append(f"{round((1 - nuevo / med) * 100)}% bajo las otras tiendas ({med:,})")
                    if motivo:
                        bajos.append(f"{nombre} · {o['s']}: {viejo:,} → {nuevo:,} ({'; '.join(motivo)})".replace(',', '.'))
                o['p'] = nuevo
                # Precio de lista que tacha la tienda: solo se guarda si es mayor al precio; sirve para ver si el descuento es real
                if r.get('l') and int(r['l']) > nuevo: o['l'] = int(r['l'])
                else: o.pop('l', None)
                if r['c'] or o['s'] in ('falabella', 'paris', 'ripley', 'pcfactory', 'sodimac', 'easy', 'sindelen'):
                    if r['c']: o['c'] = 1
                    else: o.pop('c', None)
                if r['n'] is not None:
                    vieja = o.get('note', '')
                    if not vieja or (NOTA_ESTANDAR.match(vieja) and 'Incluye' not in vieja):
                        if r['n']: o['note'] = r['n']
                        else: o.pop('note', None)
            if grupo == 'notebook':
                eq['seen'] = hoy
            else:
                eq['offers'].sort(key=lambda x: x['p'])
    resumen_cupones = aplicar_cupones(carpeta, grupos, RT)
    nuevos = reemplazar_enlaces(carpeta, grupos)
    nb_txt = '[\n' + ',\n'.join('  ' + json.dumps(n, ensure_ascii=False) for n in nbs) + '\n]'
    nb_h = nb_h[:s] + nb_txt + nb_h[e:]
    nb_h = re.sub(r"const SEEN_GAMER = '[\d-]+', SEEN_OTHER = '[\d-]+';", f"const SEEN_GAMER = '{hoy}', SEEN_OTHER = '{hoy}';", nb_h)
    nb_h = re.sub(r'Todos los precios se revisaron el \d\d-\d\d-\d{4}', f'Todos los precios se revisaron el {hoy}', nb_h)
    ph_h = ph_h[:s2] + json.dumps(phs, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/') + ph_h[e2:]
    ph_h = re.sub(r"const SEEN = '[\d-]+';", f"const SEEN = '{hoy}';", ph_h)
    ph_h = re.sub(r'(operadoras de Chile · )\d\d-\d\d-\d{4}', rf'\g<1>{hoy}', ph_h)
    ph_h = re.sub(r'(ficha de cada tienda u operadora el )\d\d-\d\d-\d{4}', rf'\g<1>{hoy}', ph_h)
    open(NB, 'w', encoding='utf-8').write(nb_h)
    open(PH, 'w', encoding='utf-8').write(ph_h)
    for k, (h, (a, b), l) in extra.items():
        h = h[:a] + json.dumps(l, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/') + h[b:]
        h = re.sub(r"const SEEN = '[\d-]+';", f"const SEEN = '{hoy}';", h)
        open(os.path.join(RAIZ, EXTRA[k][0]), 'w', encoding='utf-8').write(h)
    cambios.sort(reverse=True)
    print(f'Fecha: {hoy}. Precios que cambiaron: {len(cambios)}')
    print(f'REVISAR, precios sospechosamente bajos ({len(bajos)}): bajaron 25% o más, o quedaron 30% bajo las otras tiendas' + ('\n  ' + '\n  '.join(bajos) if bajos else ': ninguno'))
    print('Cambios más grandes:\n  ' + '\n  '.join(c[1] for c in cambios[:5]))
    print(f'Ocultos por falta de stock ({len(ocultos)}):\n  ' + '\n  '.join(ocultos))
    print(f'No revisados ({len(sin)}):\n  ' + '\n  '.join(sin))
    print('\n'.join(resumen_cupones))
    print(f'Enlaces reemplazados ({len(nuevos)}):' + ('\n  ' + '\n  '.join(nuevos) if nuevos else ' ninguno'))
    minimos_historicos()


def minimos_historicos():
    """Equipos cuyo precio más bajo de hoy (entre las ofertas visibles) es menor que el más bajo
    de todos los días anteriores. El historial sale de las versiones guardadas en git (fichas.historial)."""
    import subprocess
    try:
        if subprocess.run(['git', '-C', RAIZ, 'rev-parse', '--is-shallow-repository'], capture_output=True, text=True).stdout.strip() == 'true':
            subprocess.run(['git', '-C', RAIZ, 'fetch', '-q', '--depth=1000', 'origin', 'main'], capture_output=True, timeout=300)
        import fichas
        hist = fichas.historial()
    except Exception as err:
        print(f'Mínimos históricos: no pude leer el historial ({err}).')
        return
    if not hist:
        print('Mínimos históricos: no hay historial en git (copia sin historia).')
        return
    nb_h, _, nbs, ph_h, _, phs = cargar()
    m = re.search(r"const SEEN_GAMER = '(\d\d)-(\d\d)-(\d{4})'", nb_h)
    hoy = datetime.date(int(m.group(3)), int(m.group(2)), int(m.group(1)))
    grupos = [('notebook', nbs), ('celular', phs)] + [(EXTRA[k][1], l) for k, (_, _, l) in cargar_extra().items()]
    out = []
    for grupo, lst in grupos:
        for eq in lst:
            vis = [o for o in eq['offers'] if not o.get('x') and o.get('p')]
            antes = {d: v for d, v in hist.get(eq['id'], {}).items() if d < hoy}
            if not vis or len(antes) < 2:
                continue  # sin precio hoy o muy poca historia para hablar de "mínimo histórico"
            b = min(vis, key=lambda o: o['p'])
            lo = min(antes.values())
            # Igual que el resumen diario de avisos: al menos 3% y $3.000 bajo el mínimo anterior (evita bajadas de $10)
            if b['p'] <= lo * 0.97 and lo - b['p'] >= 3000:
                nombre = eq['name'] + (f" {eq['gb']} GB" if grupo in ('celular', 'tablet') else '')
                out.append((lo - b['p'], f"{nombre} · {b['s']}: {b['p']:,} (antes lo más bajo fue {lo:,}; seguido desde el {min(antes):%d-%m})".replace(',', '.')))
    out.sort(reverse=True)
    print(f'Mínimos históricos de hoy ({len(out)}):' + ('\n  ' + '\n  '.join(t for _, t in out) if out else ' ninguno'))


def escribir_rutas():
    json.dump(rutas_por_tienda(), open(os.path.join(RAIZ, 'herramientas', 'rutas.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    json.dump(nombres_por_tienda(), open(os.path.join(RAIZ, 'herramientas', 'nombres.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))


if __name__ == '__main__':
    if len(sys.argv) >= 2 and sys.argv[1] == 'lista': lista()
    elif len(sys.argv) >= 2 and sys.argv[1] == 'rutas': escribir_rutas()
    elif len(sys.argv) >= 3 and sys.argv[1] == 'aplicar': aplicar(sys.argv[2])
    elif len(sys.argv) >= 2 and sys.argv[1] == 'minimos': minimos_historicos()
    else: print(__doc__)
