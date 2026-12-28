"""Sección "¿Te conviene?" de cada ficha: para quién sirve el equipo, qué tiene a favor, a qué ponerle ojo y contra
cuáles conviene compararlo. Todo sale de los datos del comparador y de los precios del día: si un dato falta, no se menciona.

La usa herramientas/fichas.py. No lee ni guarda archivos.
"""
import html, re, statistics

e = lambda t: html.escape(str(t), quote=True)
_F = None  # módulo fichas (se entrega en html_consejo para no importarlo en círculo)

PLURAL = {'nb': 'notebooks', 'ph': 'celulares', 'tb': 'tablets', 'tv': 'televisores', 'cs': 'consolas', 'lv': 'equipos de lavado', 'as': 'aspiradoras',
          'bt': 'batidoras', 'cf': 'cafeteras', 'fr': 'freidoras de aire', 'ac': 'aires acondicionados', 'ck': 'cocinas y encimeras',
          'hm': 'hornos', 'co': 'colchones', 'pf': 'perfumes', 'dc': 'productos'}
FEM = {'tb', 'cs', 'as', 'bt', 'cf', 'fr', 'ck'}


def miles(n):
    return f'{int(round(n)):,}'.replace(',', '.')


def num(v):
    return f'{v:g}'.replace('.', ',')


def y(partes):
    partes = [p for p in partes if p]
    return partes[0] if len(partes) == 1 else ', '.join(partes[:-1]) + ' y ' + partes[-1] if partes else ''


def mayus(t):
    return t[:1].upper() + t[1:]


# ---------------- Con qué se compara cada equipo ----------------
def grupo(x):
    """Equipos que cumplen la misma función: solo se compara dentro del grupo. Devuelve (clave, nombre en plural)."""
    q, k = x['eq'], x['k']
    if k == 'nb':
        g = q.get('gpuTier', 0) >= 2
        return g, 'notebooks gamer' if g else 'notebooks sin tarjeta gráfica dedicada'
    if k == 'ph':
        r = bool(q.get('refurb'))
        return r, 'celulares reacondicionados' if r else 'celulares nuevos'
    if k == 'lv':
        t = _F.tipo_lv(q)
        return t, {'superior': 'lavadoras de carga superior', 'frontal': 'lavadoras de carga frontal', 'lavaseca': 'lavadoras-secadoras', 'secadora': 'secadoras'}.get(t, 'lavadoras-secadoras en torre')
    if k == 'as':
        return q.get('tipo'), {'robot': 'aspiradoras robot', 'vertical': 'aspiradoras verticales'}.get(q.get('tipo'), 'aspiradoras de arrastre')
    if k == 'bt':
        return q.get('tipo'), {'pedestal': 'batidoras de pedestal', 'mano': 'batidoras de mano'}.get(q.get('tipo'), 'batidoras de inmersión')
    if k == 'cf':
        s = q.get('sis')
        return s, {'Superautomática': 'cafeteras superautomáticas', 'Goteo': 'cafeteras de goteo', 'Espresso manual': 'cafeteras espresso'}.get(s, f'cafeteras {s}')
    if k == 'fr':
        return q.get('tipo'), {'Canasta': 'freidoras de una canasta', 'Doble canasta': 'freidoras de doble canasta'}.get(q.get('tipo'), 'hornos freidora')
    if k == 'ac':
        return (q.get('tipo'), q.get('btu')), f"aires {'split' if q.get('tipo') == 'split' else 'portátiles'} de {_F.btu(q['btu'])}"
    if k == 'ck':
        n = {'gas': 'a gas', 'induccion': 'de inducción', 'vitro': 'vitrocerámicas', 'mixta': 'mixtas'}.get(q.get('comb'), '')
        return (q.get('tipo'), q.get('comb')), f"{'cocinas' if q.get('tipo') == 'cocina' else 'encimeras'} {n}"
    if k == 'hm':
        return q.get('tipo'), {'horno': 'hornos empotrables', 'mesa': 'hornos de mesa'}.get(q.get('tipo'), 'microondas')
    if k == 'co':
        return q.get('tam'), 'colchones ' + {'K': 'King'}.get(q.get('tam'), 'de ' + _F.TAM_CO.get(q.get('tam'), ''))
    if k == 'pf':
        return q.get('gen'), {'h': 'perfumes de hombre', 'm': 'perfumes de mujer'}.get(q.get('gen'), 'perfumes unisex')
    if k == 'dc':
        return q.get('tipo'), {'sol': 'protectores solares', 'crema': 'cremas faciales', 'serum': 'sérums', 'limp': 'productos de limpieza facial',
                               'cuerpo': 'productos para cuerpo, manos y labios', 'maq': 'productos de maquillaje'}.get(q.get('tipo'), 'productos')
    if k == 'cs':
        return q.get('tipo') == 'tv', 'consolas para el TV' if q.get('tipo') == 'tv' else 'consolas portátiles'
    return k, PLURAL[k]


def plegable(q):
    return 'plegable' in (q.get('panel') or '') or bool(re.search(r'\b(Z Fold|Z Flip|Razr|Magic ?V\d|Mate X|iPhone Duo|Pura X)', q['name'], re.I))


def cercano(x, z):
    """¿Son alternativas de verdad? (mismo tamaño de pantalla, capacidad parecida, etc.)"""
    q, r, k = x['eq'], z['eq'], x['k']
    cerca = lambda f, d: bool(q.get(f)) and bool(r.get(f)) and abs(q[f] - r[f]) <= d
    if k == 'nb': return cerca('size', 1.7)
    if k == 'ph': return plegable(q) == plegable(r)
    if k == 'tb': return cerca('size', 1.6)
    if k == 'tv': return cerca('size', 3)
    if k == 'lv': return cerca('kg', 2) if q.get('kg') else cerca('kgs', 2)
    if k == 'fr': return cerca('l', 1.5)
    if k == 'hm': return cerca('l', max(4, q.get('l', 0) * .2))
    if k == 'ck': return q.get('q') == r.get('q')
    if k == 'dc':
        return bool(set(q.get('para') or []) & set(r.get('para') or [])) if q.get('para') else not r.get('para')
    return True


# (clave, valor que se compara (más es mejor), cómo se escribe). Solo cuentan los datos que tienen los dos equipos.
MEDIDAS = {
    'nb': [('gpu', lambda q: q.get('gpuTier'), lambda q: f"gráficos {q['gpu']}" if q.get('gpuTier') else 'gráficos integrados'),
           ('cpu', lambda q: q.get('cpuTier'), lambda q: f"procesador {q['cpu']}"), ('ram', lambda q: q.get('ram'), lambda q: f"{q['ram']} GB de RAM"),
           ('ssd', lambda q: q.get('ssd'), lambda q: f"{_F.gb(q['ssd'])} de disco"), ('hz', lambda q: q.get('hz'), lambda q: f"pantalla de {q['hz']} Hz")],
    'ph': [('pot', lambda q: (q.get('gb6') or [0, 0])[1] or None, lambda q: f"{miles(q['gb6'][1])} puntos de potencia en Geekbench"),
           ('gb', lambda q: q.get('gb'), lambda q: f"{_F.gb(q['gb'])} de almacenamiento"), ('ram', lambda q: q.get('ram'), lambda q: f"{q['ram']} GB de RAM"),
           ('bat', lambda q: q.get('bat'), lambda q: f"batería de {miles(q['bat'])} mAh"), ('hz', lambda q: q.get('hz'), lambda q: f"pantalla de {q['hz']} Hz"),
           ('panel', lambda q: 0 if q.get('panel') == 'LCD' else 1, lambda q: f"pantalla {q['panel']}"),
           ('red', lambda q: 0 if '(4G)' in q['name'] else 1, lambda q: 'red 4G' if '(4G)' in q['name'] else 'red 5G')],
    'tb': [('pot', lambda q: (q.get('gb6') or [0, 0])[1] or None, lambda q: f"{miles(q['gb6'][1])} puntos de potencia en Geekbench"),
           ('gb', lambda q: q.get('gb'), lambda q: f"{_F.gb(q['gb'])} de almacenamiento"), ('ram', lambda q: q.get('ram'), lambda q: f"{q['ram']} GB de RAM"),
           ('bat', lambda q: q.get('bat'), lambda q: f"batería de {miles(q['bat'])} mAh"),
           ('extra', lambda q: 1 if q.get('extra') else 0, lambda q: f"{q['extra'].lower()} en la caja" if q.get('extra') else 'cero accesorios incluidos')],
    'tv': [('img', lambda q: _F.imagen_tv(q), lambda q: f"{_F.imagen_tv(q)} de 100 en nuestro puntaje de imagen ({q['panel']})"),
           ('hz', lambda q: q.get('hz'), lambda q: f"{q['hz']} Hz"), ('size', lambda q: q.get('size'), lambda q: f"{num(q['size'])} pulgadas")],
    'cs': [('tf', lambda q: q.get('tf'), lambda q: f"{num(q['tf'])} TFLOPS de potencia gráfica"), ('gb', lambda q: q.get('gb'), lambda q: f"{_F.gb(q['gb'])} de almacenamiento"),
           ('disco', lambda q: q.get('disco'), lambda q: 'lector de discos' if q.get('disco') else 'una consola sin lector de discos'),
           ('juego', lambda q: 1 if q.get('juego') else 0, lambda q: f"{q['juego']} incluido" if q.get('juego') else 'una consola sin juego incluido')],
    'lv': [('kg', lambda q: q.get('kg') or q.get('kgs'), lambda q: f"{num(q.get('kg') or q.get('kgs'))} kg"), ('kgs', lambda q: q.get('kgs') if q.get('kg') else None, lambda q: f"secado de {num(q['kgs'])} kg"),
           ('ef', lambda q: {'A+': 8, 'A': 7, 'B': 6, 'C': 5, 'D': 4, 'E': 3, 'F': 2, 'G': 1}.get(q.get('ef')), lambda q: f"eficiencia clase {q['ef']}"),
           ('inv', lambda q: q.get('inv'), lambda q: 'motor inverter' if q.get('inv') else 'motor convencional')],
    'as': [('pa', lambda q: q.get('pa'), lambda q: f"succión de {miles(q['pa'])} Pa"), ('aw', lambda q: q.get('aw'), lambda q: f"succión de {q['aw']} AW"),
           ('w', lambda q: q.get('w'), lambda q: f"motor de {miles(q['w'])} W"), ('dep', lambda q: q.get('dep'), lambda q: f"depósito de {num(q['dep'])} L"),
           ('aut', lambda q: q.get('aut'), lambda q: f"hasta {q['aut']} minutos de batería"),
           ('base', lambda q: (0 if not q.get('base') else 1 if q['base'] == 'Autovaciado' else 2) if q.get('tipo') == 'robot' else None,
            lambda q: f"base con {q['base'][:1].lower() + q['base'][1:]}" if q.get('base') else 'base solo de carga')],
    'bt': [('w', lambda q: q.get('w'), lambda q: f"{miles(q['w'])} W"), ('vel', lambda q: q.get('vel'), lambda q: f"{q['vel']} velocidades"),
           ('bowl', lambda q: q.get('bowl'), lambda q: f"{'vaso' if q.get('tipo') == 'inmersion' else 'bol'} de {num(q['bowl'])} L")],
    'cf': [('dep', lambda q: q.get('dep'), lambda q: f"estanque de {num(q['dep'])} L"), ('bar', lambda q: q.get('bar'), lambda q: f"{q['bar']} bar de presión"),
           ('leche', lambda q: 1 if q.get('leche') else 0, lambda q: q['leche'][:1].lower() + q['leche'][1:] if q.get('leche') else 'un modelo sin sistema de leche')],
    'fr': [('l', lambda q: q.get('l'), lambda q: f"{num(q['l'])} litros"), ('w', lambda q: q.get('w'), lambda q: f"{miles(q['w'])} W"),
           ('dig', lambda q: q.get('dig'), lambda q: 'panel digital' if q.get('dig') else 'perillas manuales')],
    'ac': [('inv', lambda q: q.get('inv'), lambda q: 'compresor inverter' if q.get('inv') else 'compresor convencional'),
           ('calor', lambda q: q.get('calor'), lambda q: 'frío y calor' if q.get('calor') else 'solo frío'),
           ('ef', lambda q: _F.EF_AC.get(q.get('ef') or ''), lambda q: f"eficiencia clase {q['ef']}"), ('wifi', lambda q: q.get('wifi'), lambda q: 'Wi-Fi' if q.get('wifi') else 'un modelo sin Wi-Fi')],
    'ck': [('a', lambda q: q.get('a'), lambda q: f"{num(q['a'])} cm de ancho"), ('hl', lambda q: q.get('hl'), lambda q: f"horno de {num(q['hl'])} L")],
    'hm': [('l', lambda q: q.get('l'), lambda q: f"{num(q['l'])} litros"), ('w', lambda q: q.get('w') if q.get('tipo') != 'horno' else None, lambda q: f"{miles(q['w'])} W")],
    'co': [], 'pf': [('ml', lambda q: q.get('ml'), lambda q: f"{q['ml']} ml")], 'dc': [],
}
# Precio por unidad: (campo, texto de la unidad, multiplicador)
UNIDAD = {'tv': ('size', 'por pulgada', 1), 'lv': ('kg', 'por kilo de lavado', 1), 'fr': ('l', 'por litro', 1), 'hm': ('l', 'por litro', 1),
          'pf': ('ml', 'por cada 100 ml', 100), 'dc': ('cant', 'por cada 100', 100)}


def precio(x):
    """Precio sin cupones: los cupones vencen y el texto quedaría mintiendo."""
    return _F.precio_tienda(x)


def unitario(x):
    if x['k'] not in UNIDAD or not x['os']: return None
    campo, _, m = UNIDAD[x['k']]
    q = x['eq']
    if x['k'] == 'dc' and (q.get('cant', 0) < 15 or q.get('tipo') == 'maq'): return None
    return precio(x) / q[campo] * m if q.get(campo) else None


# ---------------- Para quién ----------------
def para_quien(x):
    q, k = x['eq'], x['k']
    if k == 'nb':
        if q.get('gpuTier', 0) >= 2:
            t = {2: 'para juegos populares y livianos bajando un poco la calidad, además de estudiar y trabajar', 3: 'para jugar en Full HD con buena calidad y empezar a editar video',
                 4: 'para jugar títulos nuevos en calidad alta y editar video o diseñar en 3D'}.get(q['gpuTier'], 'para los juegos más exigentes, edición de video pesada y trabajo en 3D')
        elif q.get('cpuTier', 0) <= 2 or q.get('ram', 0) < 12:
            t = 'para estudiar, navegar, ver clases o películas y trabajar con documentos'
        elif q.get('cpuTier', 0) >= 4 and q.get('ram', 0) >= 16:
            t = 'para trabajo pesado de oficina, programar, editar fotos y tener muchas cosas abiertas a la vez'
        else:
            t = 'para trabajar o estudiar todo el día con varios programas y muchas pestañas abiertas'
        s = q.get('size') or 0
        f = (f' Con {num(s)} pulgadas es fácil de llevar en la mochila.' if s and s <= 14.5 else
             f' Con {num(s)} pulgadas es más cómodo en un escritorio que para andar trayéndolo.' if s >= 16 else f' La pantalla de {num(s)} pulgadas es el tamaño intermedio: sirve en la casa y se puede trasladar.')
        return f'Sirve {t}.{f}'
    if k in ('ph', 'tb'):
        m, a = (q.get('gb6') or [0, 0])[1], q.get('antutu') or 0
        if m >= 7000: t = 'para juegos exigentes, editar video y usar varias aplicaciones a la vez sin que se ponga lento'
        elif m >= 3500: t = 'para uso intenso todo el día y la mayoría de los juegos'
        elif m >= 1900: t = 'para redes sociales, video, fotos y juegos livianos'
        elif m: t = 'para lo básico: mensajes, llamadas, redes y video' if k == 'ph' else 'para lo básico: video, lectura, tareas y navegar'
        else: t = 'para redes, video y uso diario' if (q.get('ram') or 0) >= 6 else ('para lo básico: mensajes, llamadas, redes y video' if k == 'ph' else 'para lo básico: video, lectura, tareas y navegar')
        s = q.get('size') or 0
        if k == 'ph':
            f = (f' Con {num(s)} pulgadas es de los compactos: se maneja con una mano.' if 0 < s <= 6.3 else
                 f' Su pantalla de {num(s)} pulgadas es grande: cómoda para ver video, menos para el bolsillo.' if 6.8 <= s < 7.4 else '')
        else:
            f = (f" Viene con {q['extra'].lower()}, así que sirve para tomar apuntes o escribir sin gastar en accesorios." if q.get('extra') else
                 f' Con {num(s)} pulgadas es liviana para leer y ver video en cualquier parte.' if 0 < s < 9.5 else f' Con {num(s)} pulgadas da espacio para tener dos aplicaciones lado a lado.' if s >= 12 else '')
        return f'Sirve {t}.{f}'
    if k == 'tv':
        s = q.get('size') or 0
        # Misma regla de /calculadora-tamano-tv: distancia en pulgadas dividida entre 1,5 (cine) y 1,8 (uso normal)
        a, b = s * 0.0254 * 1.5, s * 0.0254 * 1.8
        d = f'Se ve mejor si te sientas a entre {num(round(a, 1))} y {num(round(b, 1))} metros' if round(a, 1) != round(b, 1) else f'Se ve mejor a unos {num(round(a, 1))} metros'
        p = {'OLED': 'Su panel OLED apaga cada punto por separado, así que el negro es negro de verdad: ideal para películas con poca luz',
             'Mini LED': 'Su panel Mini LED ilumina por zonas: buen contraste y harto brillo, útil si la pieza es clara',
             'QLED': 'Su panel QLED da colores más vivos que un LED común', 'NanoCell': 'Su panel NanoCell da colores más vivos que un LED común',
             'QNED': 'Su panel QNED mejora el color frente a un LED común', 'Micro RGB': 'Su panel Micro RGB está entre lo más avanzado en color y brillo',
             'LED': 'Es un LED, la tecnología más sencilla: cumple para noticias, series y dibujos animados'}.get(q.get('panel'))
        return f'{d}.' + (f' {p}.' if p else '')
    if k == 'cs':
        t = {'tv': 'para jugar en el living, conectada al televisor', 'hibrida': 'para jugar en el televisor y seguir la partida fuera de la casa', 'portatil': 'solo para jugar en la mano: no se conecta al televisor'}.get(q.get('tipo'), 'para jugar')
        r = f" Llega hasta {q['res']}" + (f" y {q['fps']} cuadros por segundo" if q.get('fps') else '') + ', según el juego.' if q.get('res') else ''
        return f'Sirve {t}.{r}'
    if k == 'lv':
        c, t = q.get('kg') or q.get('kgs') or 0, _F.tipo_lv(q)
        n = 'una o dos personas' if c < 9 else 'dos o tres personas' if c < 10 else 'una familia de tres o cuatro' if c < 13 else 'una familia de cuatro o cinco' if c < 17 else 'una familia grande o para lavar frazadas y plumones en la casa'
        f = {'superior': 'Al cargarse por arriba no tienes que agacharte y puedes sumar una prenda olvidada', 'frontal': 'Al cargarse por el frente suele gastar menos agua y puedes aprovechar el espacio de arriba',
             'lavaseca': 'Lava y seca en el mismo equipo: útil en departamento o si no tienes dónde colgar', 'torre': 'Lava y seca en una torre: ocupa el piso de una sola máquina', 'secadora': 'Solo seca: va junto a tu lavadora'}.get(t, '')
        return f'Con {num(c)} kg suele alcanzar para {n}. {f}.'
    if k == 'as':
        if q.get('tipo') == 'robot':
            return 'Sirve para mantener el piso limpio día a día sin estar encima' + (', y además pasa la mopa' if q.get('mopa') else '') + '. No reemplaza una limpieza a fondo de rincones y escaleras.'
        if q.get('tipo') == 'vertical':
            return ('Sirve para repasos rápidos en la semana: se guarda parada y se saca en segundos.' + (f" Con hasta {q['aut']} minutos de batería, piensa en una pasada por carga." if q.get('aut') else ''))
        return 'Sirve para limpiar a fondo la casa completa: es más pesada de sacar, pero no depende de una batería.'
    if k == 'bt':
        return {'pedestal': 'Sirve si haces masas, merengues o queques seguido: trabaja sola y te deja las manos libres.', 'mano': 'Sirve para queques, cremas y claras de vez en cuando, y se guarda en un cajón.'}.get(
            q.get('tipo'), 'Sirve para sopas, papillas, salsas y batidos directo en la olla o en el vaso.')
    if k == 'cf':
        s = q.get('sis')
        t = {'Superautomática': 'Sirve si tomas varios cafés al día y quieres grano recién molido apretando un botón', 'Espresso manual': 'Sirve si te gusta preparar el café tú mismo y regular cada paso',
             'Goteo': 'Sirve para hacer una jarra completa y compartirla en el desayuno o la oficina', 'Nespresso Original': 'Sirve para un espresso rápido, con muchas marcas de cápsulas compatibles para elegir',
             'Nespresso Vertuo': 'Sirve si prefieres tazas largas con espuma sin complicarte', 'Dolce Gusto': 'Sirve si en la casa piden de todo: café, capuchino o chocolate en cápsula',
             'Multicápsula': 'Sirve si no quieres amarrarte a una sola marca de cápsulas'}.get(s, 'Sirve para el café de todos los días')
        return t + '.'
    if k == 'fr':
        l = q.get('l') or 0
        n = 'una o dos personas' if l < 4 else 'dos o tres personas' if l < 5.5 else 'una familia de cuatro' if l < 8 else 'una familia grande o para cocinar un pollo entero'
        f = {'Doble canasta': ' Las dos canastas cocinan dos cosas distintas a la vez.', 'Horno': ' Por su formato también sirve para hornear y tostar en bandeja.'}.get(q.get('tipo'), '')
        return f'Con {num(l)} litros suele alcanzar para {n}.{f}'
    if k == 'ac':
        m = round(q['btu'] / 480 / 5) * 5
        return (f"Sus {_F.btu(q['btu'])} alcanzan para una pieza de unos {m} m² con techo de 2,4 m. " +
                ('También calienta, así que te sirve en invierno.' if q.get('calor') else 'Solo enfría: para el invierno necesitas otra solución.'))
    if k == 'ck':
        n = q.get('q') or 0
        z = {'gas': 'Al ser a gas calienta al tiro y sirve cualquier olla', 'induccion': 'La inducción es la más rápida y segura, pero necesita ollas con fondo magnético', 'vitro': 'La vitrocerámica sirve con cualquier olla de fondo plano y se limpia con un paño',
             'mixta': 'Combina dos energías, así que puedes seguir cocinando si falta una'}.get(q.get('comb'), '')
        p = f"Con {n} {'puesto' if n == 1 else 'puestos'} alcanza para " + ('uno o dos, o para una segunda cocina' if n <= 2 else 'el uso diario de una familia' if n <= 4 else 'cocinar varias ollas grandes a la vez') + '. ' if n else ''
        return p + (z + '.' if z else '')
    if k == 'hm':
        l = q.get('l') or 0
        if q.get('tipo') == 'microondas':
            return f'Con {num(l)} litros ' + ('cabe un plato normal: bien para una o dos personas o la oficina.' if l < 23 else 'cabe un plato grande o una fuente mediana: bien para una familia.')
        if q.get('tipo') == 'mesa':
            return f'Con {num(l)} litros ' + ('sirve para tostar, gratinar y calentar porciones chicas.' if l < 25 else 'cabe una pizza o un queque; se enchufa y no necesita instalación.' if l < 40 else 'cabe un pollo entero y se acerca al uso de un horno de cocina, sin instalarlo.')
        return f'Con {num(l)} litros ' + ('es de los compactos: mide bien si usas fuentes grandes.' if l < 55 else 'caben las fuentes de una familia.') + ' Va dentro del mueble, así que revisa las medidas del espacio antes de comprar.'
    if k == 'co':
        f = {'Firme': 'La firmeza alta suele acomodar a quienes duermen de espalda o boca abajo', 'Intermedio': 'La firmeza intermedia es la más versátil' + (', sobre todo si en la cama duermen dos con gustos distintos' if q.get('tam') in ('2', 'K') else ': acomoda a la mayoría'),
             'Suave': 'Un colchón suave suele acomodar a quienes duermen de lado'}.get(q.get('firmeza'))
        t = {'1': 'Es para una persona', '1.5': 'Es para una persona que quiere más espacio', '2': 'Es para dos personas', 'K': 'Es para dos personas con espacio de sobra'}.get(q.get('tam'), '')
        return f"{t}: mide {q['ancho']} cm de ancho." + (f' {f}.' if f else '')
    if k == 'pf':
        c = {'edc': 'Es una colonia: fresca y corta, para reaplicar en el día', 'edt': 'Al ser Eau de Toilette es más liviano: cómodo para el día, la oficina o el calor', 'edp': 'Al ser Eau de Parfum tiene más concentración: rinde mejor en la noche y en días fríos',
             'parfum': 'Es la concentración más alta: basta con poca cantidad'}.get(q.get('conc'), '')
        return f"{c}. Su familia es {q['fam'].lower()}, y en la piel suele durar {_F.DURA_PF.get(q.get('conc'), 'algunas horas')}." if q.get('fam') else c + '.'
    if k == 'dc':
        p = [_F.PARA_DC[a].lower() for a in q.get('para') or []]
        t = {'sol': 'Protector solar', 'crema': 'Crema para el rostro', 'serum': 'Sérum', 'limp': 'Producto para limpiar el rostro', 'cuerpo': 'Producto para cuerpo, manos o labios', 'maq': 'Producto de maquillaje'}.get(q.get('tipo'), 'Producto')
        cu = {'sol': 'Va al final de la rutina de la mañana y se repone cada dos horas al aire libre', 'serum': 'Se aplica sobre la piel limpia, antes de la crema', 'limp': 'Se usa antes de los demás productos',
              'crema': 'Se aplica después del sérum' + (' y, de día, antes del protector solar' if not q.get('fps') else '')}.get(q.get('tipo'), '')
        d = q.get('dato')
        dirig = '' if not p else ' para niños' if p == ['niños'] else ' que la marca orienta a: ' + y(p)
        return f"{t}{dirig}." + (f' Lo que destaca: {d[:1].lower() + d[1:] if not d[:2].isupper() else d}.' if d else '') + (f' {cu}.' if cu else '')
    return ''


# ---------------- A favor y a qué ponerle ojo ----------------
def porcentaje(v, todos_v):
    """Qué parte del grupo tiene un valor menor (0 a 1)."""
    return sum(1 for w in todos_v if w < v) / len(todos_v)


def parecidos_tam(x, pares):
    """Para el precio por cantidad: lo grande siempre sale más barato por litro, kilo o pulgada, así que se mira solo entre tamaños parecidos."""
    if x['k'] not in UNIDAD: return pares
    c = UNIDAD[x['k']][0]
    v = x['eq'].get(c)
    return [z for z in pares if v and z['eq'].get(c) and abs(z['eq'][c] - v) <= v * (.5 if x['k'] in ('pf', 'dc') else .2)]


def pros_y_ojos(x, pares, plural):
    q, k = x['eq'], x['k']
    bien, ojo = [], []
    n = len(pares)
    # Lugar dentro de su grupo, dato por dato
    if n >= 8:
        for clave, val, txt in MEDIDAS[k]:
            if clave in ('gpu', 'cpu', 'panel', 'red', 'size', 'extra', 'juego', 'disco', 'inv', 'calor', 'wifi', 'dig', 'leche', 'base', 'a'): continue
            v = val(q)
            vs = [w for w in (val(p['eq']) for p in pares) if w is not None]
            if v is None or len(vs) < 8 or len(set(vs)) < 3: continue
            r = porcentaje(v, vs)
            if r >= .6: bien.append((r, f'{mayus(txt(q))}: más que el {int(r * 100)}% de los {plural} que comparamos' if plural.split()[0] not in FEM_PAL else f'{mayus(txt(q))}: más que el {int(r * 100)}% de las {plural} que comparamos'))
            peor = sum(1 for w in vs if w > v) / len(vs)
            if peor >= .7: ojo.append((peor, f"{mayus(txt(q))}: el {int(peor * 100)}% de {'las' if plural.split()[0] in FEM_PAL else 'los'} {plural} trae más"))
    bien.sort(key=lambda t: -t[0]); ojo.sort(key=lambda t: -t[0])
    bien, ojo = [t for _, t in bien[:3]], [t for _, t in ojo[:2]]
    # Precio por unidad contra lo habitual del grupo
    u, us = unitario(x), [v for v in map(unitario, parecidos_tam(x, pares)) if v]
    if u and len(us) >= 6:
        med = statistics.median(us)
        un = UNIDAD[k][1] + (' ' + q.get('un', 'ml') if k == 'dc' else '')
        art = 'las' if plural.split()[0] in FEM_PAL else 'los'
        if u <= med * .85: bien.insert(0, f'Buen precio por cantidad: {_F.plata(u)} {un}, cuando lo habitual entre {art} {plural} de tamaño parecido es {_F.plata(med)}')
        elif u >= med * 1.25: ojo.insert(0, f'Pagas {_F.plata(u)} {un}; lo habitual entre {art} {plural} de tamaño parecido es {_F.plata(med)}')
    # Reglas propias de cada categoría
    B, O = bien.append, ojo.append
    if k == 'nb':
        if q.get('gpuTier', 0) < 2: O('Sus gráficos son integrados: no es para juegos exigentes')
        elif (q.get('hz') or 0) == 60: O('La pantalla es de 60 Hz, poco para un notebook gamer')
        if q.get('ram', 0) <= 8: O('8 GB de RAM quedan justos si abres muchas cosas a la vez')
        if q.get('ssd', 0) <= 256: O('256 GB de disco se llenan rápido con fotos y programas')
    if k == 'ph':
        if plegable(q): B('Se pliega: pantalla grande que ocupa menos espacio al guardarlo')
        if q.get('gb', 0) <= 64: O('64 GB se llenan rápido con fotos y WhatsApp')
        if (q.get('ram') or 0) <= 4: O('4 GB de RAM o menos: puede ponerse lento con varias aplicaciones')
        if '(4G)' in q['name']: O('No tiene 5G')
        if q.get('panel') == 'LCD' and precio(x) > 250000: O('La pantalla es LCD; a este precio ya hay pantallas AMOLED')
        if (q.get('chg') or 0) >= 60: B(f"Carga rápida de {q['chg']} W")
        if q.get('panel') and q['panel'] != 'LCD' and precio(x) <= 250000: B(f"Pantalla {q['panel']}, poco común a este precio")
    if k == 'tb':
        if (q.get('ram') or 0) <= 4: O('4 GB de RAM: justo para usar varias aplicaciones a la vez')
        if q.get('net') == 'Wi-Fi': O('Solo tiene Wi-Fi: fuera de la casa necesitas compartir internet del celular')
        elif q.get('net'): B(f"Tiene {q['net']}: con un chip se conecta en cualquier parte")
    if k == 'tv':
        if (q.get('hz') or 0) >= 120: B(f"{q['hz']} Hz: los deportes y los juegos de PlayStation 5 o Xbox se ven más fluidos")
        elif q.get('hz') == 60: O('60 Hz: suficiente para series, pero no aprovecha al máximo una consola nueva')
        if q.get('res') in ('HD', 'Full HD') and (q.get('size') or 0) >= 43: O(f"Es {q['res']}: en este tamaño ya conviene 4K")
        if q.get('gama') == 't': B('Es de la serie tope de línea de su marca')
        if q.get('gama') == 'e': O('Es de la gama de entrada de su marca')
    if k == 'cs':
        B('Trae lector de discos: puedes comprar juegos usados o prestarlos') if q.get('disco') else (O('No lee discos: solo juegos digitales') if q.get('plat') != 'Nintendo' else None)
        if q.get('plat') == 'PC portátil':
            B('Es un computador para jugar en la mano: corre juegos de PC, como los de Steam')
            O('Para verla en el televisor necesitas un cable o adaptador USB-C, que se compra aparte')
        if q.get('juego'): B(f"Incluye {q['juego']}")
        if (q.get('gb') or 0) <= 64: O(f"{_F.gb(q['gb'])} de almacenamiento: vas a necesitar una tarjeta de memoria")
        if (q.get('year') or 2026) <= 2019: O(f"Salió en {q['year']}: ya existe una generación más nueva")
    if k == 'lv':
        if q.get('inv'): B('Motor inverter: regula la velocidad, así que suele hacer menos ruido y gastar menos luz')
        if q.get('inv') == 0: O('Motor convencional, sin inverter')
        if q.get('kg') and q.get('kgs') and q['kgs'] < q['kg']: O(f"Seca menos de lo que lava ({num(q['kgs'])} kg contra {num(q['kg'])} kg): una carga llena se seca en dos tandas")
        if q.get('vapor'): B('Tiene lavado con vapor')
        if q.get('auto') == 0: O('Es semiautomática: hay que pasar la ropa al centrifugado a mano')
        if not q.get('ef'): O('La tienda no informa la eficiencia energética: pregúntala antes de comprar')
    if k == 'as':
        if q.get('base') and q['base'] != 'Autovaciado': B('La base vacía el polvo y lava la mopa sola')
        elif q.get('base'): B('La base vacía el polvo sola')
        if q.get('nav') in ('Sensores', 'Giroscopio'): O('Se ubica sin láser: es menos ordenada para recorrer casas grandes')
        elif q.get('nav'): B(f"Se ubica con {q['nav'][:1].lower() + q['nav'][1:]}: arma un mapa y limpia en orden")
        if q.get('tipo') == 'robot' and not q.get('mopa'): O('No pasa la mopa')
        if not q.get('pa') and not q.get('aw'): O('La tienda no informa la succión; la potencia del motor no dice cuánto aspira')
    if k == 'bt':
        if q.get('metal'): B('El bol es de acero: aguanta más que uno de plástico')
        if q.get('turbo'): B('Tiene función turbo')
        if q.get('tipo') == 'pedestal' and not q.get('bowl'): O('La tienda no informa el tamaño del bol')
        if not q.get('vel'): O('La tienda no informa cuántas velocidades tiene')
    if k == 'cf':
        B(f"Para la leche: {q['leche'][:1].lower() + q['leche'][1:]}") if q.get('leche') else O('No trae sistema para la leche')
        if q.get('sis') == 'Nespresso Vertuo': O('Usa solo cápsulas Nespresso Vertuo: no sirven las compatibles de Nespresso Original')
        if q.get('sis') == 'Nespresso Original': B('Acepta cápsulas compatibles de otras marcas, que suelen salir más baratas')
        if (q.get('dep') or 9) < .7 and not any(t.startswith('Estanque') for t in ojo): O(f"El estanque es chico ({num(q['dep'])} L): hay que rellenarlo seguido")
    if k == 'fr':
        if q.get('vis'): B('Tiene visor: miras la comida sin abrirla')
        B('Panel digital con programas') if q.get('dig') else O('Es de perillas: más simple, sin programas guardados')
        if not q.get('w'): O('La tienda no informa la potencia')
    if k == 'ac':
        if q.get('inv'): B('Compresor inverter: mantiene la temperatura sin prender y apagar, y suele gastar menos luz')
        else: O('No es inverter: prende y apaga, y suele gastar más luz')
        if q.get('wifi'): B('Se maneja desde el celular por Wi-Fi')
        if (q.get('ef') or '').startswith('A'): B(f"Eficiencia clase {q['ef']}")
        elif not q.get('ef'): O('La tienda no informa la eficiencia energética')
        O('Necesita instalación: pregunta si está incluida en el precio' if q.get('tipo') == 'split' else 'Es portátil: hay que sacar la manguera por una ventana y hace más ruido que un split')
    if k == 'ck':
        if q.get('seg'): B('Tiene válvula de seguridad: corta el gas si se apaga la llama')
        elif q.get('comb') in ('gas', 'mixta'): O('La tienda no informa si trae válvula de seguridad: pregúntalo')
        if q.get('hf'): B('Parrillas de hierro fundido: más firmes para ollas pesadas')
        if q.get('ench'): B('Encendido eléctrico: no necesitas fósforos')
        if q.get('grill'): B('El horno tiene grill para dorar')
        if q.get('comb') in ('gas', 'mixta'): O('Confirma que sea para tu tipo de gas (licuado o natural)')
        if q.get('comb') in ('vitro', 'induccion'): O('Consume harta electricidad: revisa que tu instalación la soporte')
        if q.get('tipo') == 'encimera': O('Va empotrada: mide el corte de la cubierta')
    if k == 'hm':
        if q.get('conv'): B('Tiene convección: el aire caliente circula y cocina más parejo')
        if q.get('grill'): B('Tiene grill para dorar y gratinar')
        if q.get('spiedo'): B('Trae spiedo para asar un pollo girando')
        if q.get('micro'): B('Además funciona como microondas')
        if q.get('tipo') != 'microondas' and not q.get('tmp'): O('La tienda no informa si tiene temporizador')
        if q.get('tipo') == 'microondas' and not q.get('grill'): O('No tiene grill: calienta, pero no dora')
    if k == 'co':
        s = ('Resortes independientes: ' + ('se siente menos cuando el otro se mueve' if q.get('tam') in ('2', 'K') else 'cada uno se adapta al peso por separado')) if q.get('sistema') == 'Pocket' else None
        if s: B(s)
        if q.get('sistema') == 'Bonnell': O('Resortes Bonnell, unidos entre sí: se nota más el movimiento de la otra persona' if q.get('tam') in ('2', 'K') else 'Resortes Bonnell: es el sistema más sencillo')
        if q.get('tipo') == 'espuma': B('Es de espuma: no suena y reparte bien el peso')
        if q.get('tipo') == 'hibrido': B('Híbrido: combina resortes con capas de espuma')
        ps = [precio(p) for p in pares]
        if len(ps) >= 8:
            r = sum(1 for v in ps if v > precio(x)) / len(ps)
            if r >= .6: B(f'Más barato que el {int(r * 100)}% de los {plural} que comparamos')
            elif r <= .2: O(f'Está entre los más caros de los {plural} que comparamos')
    if k == 'pf':
        if q.get('propia'): O('Se compra en la web de la marca y llega desde España')
        if q.get('conc') in ('edt', 'edc'): O('Dura menos en la piel que un Eau de Parfum')
        if q.get('arabe'): B('Es de perfumería árabe: aromas intensos a menor precio')
    if k == 'dc':
        if (q.get('fps') or 0) >= 50: B('FPS 50 o más: protección muy alta')
        elif q.get('fps') and q.get('tipo') == 'sol': O(f"FPS {q['fps']}: en verano conviene 50 o más")
        if q.get('col'): B('Tiene color, así que empareja el tono')
        if q.get('tonos'): O('Viene en varios tonos: el precio puede cambiar según el que elijas')
        if q.get('tipo') in ('serum', 'crema') and not q.get('fps'): O('No tiene protección solar: de día complétalo con un bloqueador')
    return list(dict.fromkeys(bien))[:4], list(dict.fromkeys(ojo))[:3]


FEM_PAL = {'lavadoras', 'lavadoras-secadoras', 'secadoras', 'aspiradoras', 'batidoras', 'cafeteras', 'freidoras', 'cocinas', 'encimeras', 'consolas', 'tablets', 'cremas'}


# ---------------- Contra cuáles compararlo ----------------
def diferencias(x, z):
    """Qué gana y qué pierde z frente a x. Devuelve (ganancias, pérdidas, puntos, datos en común)."""
    q, r = x['eq'], z['eq']
    gana, pierde, pts, n = [], [], 0, 0
    for clave, val, txt in MEDIDAS[x['k']]:
        a, b = val(q), val(r)
        if a is None or b is None: continue
        n += 1
        if a == b: continue
        rel = (b - a) / max(abs(a), abs(b), 1)
        if clave in ('pot', 'bat', 'img', 'size', 'w', 'l', 'a') and abs(rel) < .05: continue  # diferencia que no se nota
        pts += rel
        (gana if b > a else pierde).append((abs(rel), txt(r)))
    orden = lambda l: [t for _, t in sorted(l, key=lambda t: -t[0])][:2]
    return orden(gana), orden(pierde), pts, n


def rivales(x, pares, urls):
    """Hasta tres frases con alternativas: una mejor compra, una más barata y una que vale la pena si se estira el presupuesto."""
    p, k = precio(x), x['k']
    c = [z for z in pares if z['id'] != x['id'] and cercano(x, z) and z['nombre'] != x['nombre']]
    link = lambda z: f'<a href="{urls[z["id"]]}">{e(z["nombre"])}</a>'
    out, usados = [], set()
    if k in ('co', 'pf', 'dc'):
        # Aquí no hay "mejor" medible: se compara lo mismo por precio (o por precio según cantidad)
        q = x['eq']
        if k == 'co':
            c = [z for z in c if z['eq'].get('tipo') == q.get('tipo') and z['eq'].get('firmeza') == q.get('firmeza')]
            que = f"también es de {TIPO_TXT.get(q.get('tipo'), 'su tipo')}" + (f" y de firmeza {FIRMEZA.get(q['firmeza'], q['firmeza'].lower())}" if q.get('firmeza') else '')
        elif k == 'pf':
            c = [z for z in c if z['eq'].get('conc') == q.get('conc')]
            misma = [z for z in c if z['eq'].get('fam') == q.get('fam')]
            c, que = (misma, f"es de la misma familia ({q['fam'].lower()})") if misma else (c, f"también es {_F.CONC_PF.get(q.get('conc'))}, aunque de otra familia de aromas,")
        else:
            c = [z for z in c if z['eq'].get('fps') == q.get('fps') and z['marca'] != x['marca']]
            que = ', '.join(t for t in ['es del mismo tipo', 'apunta a lo mismo' if q.get('para') else '', f"también tiene FPS {q['fps']}" if q.get('fps') else ''] if t)
        val = (lambda z: unitario(z)) if k != 'co' else precio
        c = [z for z in c if val(z)]
        mio = val(x)
        if not mio or not c: return []
        un = '' if k == 'co' else ' ' + UNIDAD[k][1] + (' ' + q.get('un', 'ml') if k == 'dc' else '')
        menos = sorted([z for z in c if val(z) < mio * .95], key=lambda z: -val(z))
        cerca = sorted(c, key=lambda z: abs(val(z) - mio))
        for z in (menos[-1:] + menos[:1] if len(menos) > 1 else menos[:1]) + [z for z in cerca if val(z) >= mio]:
            if z['id'] in usados or len(out) == 3: continue
            usados.add(z['id'])
            v = val(z)
            dif = (f'cuesta {_F.plata(v)}{un} contra {_F.plata(mio)} de este' if un and abs(v - mio) >= 1 else 'cuesta lo mismo' if un else f'cuesta {_F.plata(mio - v)} menos' if v < mio else f'cuesta {_F.plata(v - mio)} más' if v > mio else 'cuesta lo mismo')
            out.append(f'{link(z)}: {que} y {dif}.')
        return out
    info = [(z, precio(z), *diferencias(x, z)) for z in c]
    info = [t for t in info if t[5] >= 2]
    def sumar(z, frase):
        usados.add(z['id']); out.append(f'{link(z)}: {frase}.')
    # 1) Cuesta menos (o igual) y no pierde en nada
    mejor = sorted([t for t in info if t[1] <= p and not t[3] and (t[2] or t[1] <= p * .95)], key=lambda t: (-t[4], t[1]))
    if mejor:
        z, pz, g, _, _, _ = mejor[0]
        sumar(z, (f'cuesta {_F.plata(p - pz)} menos' if pz < p else 'cuesta lo mismo') + (f' y trae más: {y(g)}' if g else f' y es igual en lo que comparamos ({iguales(x, z)})'))
    # 2) Más barato, diciendo qué se pierde
    barato = sorted([t for t in info if p * .55 <= t[1] <= p * .93 and t[3] and t[0]['id'] not in usados], key=lambda t: (-(t[4] + (p - t[1]) / p), t[1]))
    if barato:
        z, pz, g, d, _, _ = barato[0]
        sumar(z, f'cuesta {_F.plata(p - pz)} menos, pero baja a {y(d)}' + (f'. A cambio tiene {y(g)}' if g else ''))
    # 3) Un poco más caro, diciendo qué se gana
    caro = sorted([t for t in info if p < t[1] <= p * 1.35 and t[2] and t[4] > .1 and t[0]['id'] not in usados], key=lambda t: (-(t[4] - (t[1] - p) / p), t[1]))
    if caro:
        z, pz, g, d, _, _ = caro[0]
        sumar(z, f'por {_F.plata(pz - p)} más sube a {y(g)}' + (f', aunque baja a {y(d)}' if d else ''))
    # Sin datos que marquen diferencia: al menos los de la misma clase con precio más cercano
    if not out:
        for z in sorted(c, key=lambda z: abs(precio(z) - p))[:2]:
            dif = precio(z) - p
            sumar(z, 'cumple la misma función y cuesta ' + (f'{_F.plata(-dif)} menos' if dif < 0 else f'{_F.plata(dif)} más' if dif else 'lo mismo'))
    return out


NOMBRE = {'gpu': 'gráficos', 'cpu': 'procesador', 'ram': 'RAM', 'ssd': 'disco', 'hz': 'fluidez de pantalla', 'pot': 'potencia', 'gb': 'almacenamiento', 'bat': 'batería',
          'panel': 'pantalla', 'red': 'red', 'extra': 'accesorios', 'img': 'imagen', 'size': 'tamaño', 'tf': 'potencia', 'disco': 'lector de discos', 'juego': 'juego incluido',
          'kg': 'capacidad', 'kgs': 'secado', 'ef': 'eficiencia', 'inv': 'motor', 'pa': 'succión', 'aw': 'succión', 'w': 'potencia', 'dep': 'depósito', 'aut': 'autonomía', 'base': 'base',
          'vel': 'velocidades', 'bowl': 'tamaño del bol', 'bar': 'presión', 'leche': 'sistema de leche', 'l': 'capacidad', 'dig': 'panel', 'calor': 'frío y calor', 'wifi': 'Wi-Fi',
          'a': 'ancho', 'hl': 'tamaño del horno'}


def iguales(x, z):
    """Datos que tienen los dos equipos, para decir en qué se comparó."""
    return y([NOMBRE[c] for c, val, _ in MEDIDAS[x['k']] if val(x['eq']) is not None and val(z['eq']) is not None])


FIRMEZA = {'Firme': 'alta', 'Intermedio': 'intermedia', 'Suave': 'suave'}
TIPO_TXT = {'resorte': 'resortes', 'espuma': 'espuma', 'hibrido': 'tipo híbrido'}


def html_consejo(fichas, x, todos, urls):
    """Sección lista para la ficha, o '' si el equipo no tiene precio hoy (ahí la ficha ya muestra parecidos)."""
    global _F
    _F = fichas
    if not x['os']: return ''
    clave, plural = grupo(x)
    pares = [z for z in todos if z['k'] == x['k'] and z['os'] and grupo(z)[0] == clave]
    para = para_quien(x)
    bien, ojo = pros_y_ojos(x, pares, plural)
    riv = rivales(x, pares, urls)
    lista = lambda t, c, l: f'<div class="cj {c}"><h3>{t}</h3><ul>{"".join(f"<li>{e(i)}.</li>" for i in l)}</ul></div>' if l else ''
    listas = lista('A favor', 'cj-si', bien) + lista('Ojo con esto', 'cj-ojo', ojo)
    return (f'<section class="bloque" aria-labelledby="t0"><h2 id="t0">¿Te conviene?</h2><p class="cjP">{e(para)}</p>'
            + (f'<div class="cjs">{listas}</div>' if listas else '')
            + (f'<h3 class="cjH">Antes de decidir, compáralo con</h3><ul class="cjR">{"".join(f"<li>{r}</li>" for r in riv)}</ul>' if riv else '')
            + f'<p class="nota">Sale de los datos que informan las tiendas y de los precios de hoy sin cupones{f', entre {len(pares)} {e(plural)}' if len(pares) >= 4 else ''}.</p></section>')
