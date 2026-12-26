// Página corta con el puma para los enlaces que llegan por correo (darse de baja, confirmar el correo).
export const pagina = (titulo, cuerpo, estado = 200) => new Response(`<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex"><title>${titulo} | ¿Cuál me conviene?</title>
<link rel="icon" href="/assets/puma-icono-48.png" type="image/png">
<style>
:root{color-scheme:light dark}
body{margin:0;min-height:100vh;display:grid;place-items:center;background:#F3F5FA;color:#10152B;font:16px/1.55 system-ui,-apple-system,"Segoe UI",sans-serif;padding:16px}
main{max-width:440px;width:100%;background:#fff;border:1px solid #DCE1EE;border-radius:18px;padding:28px 24px;text-align:center}
img{width:72px;height:72px;border-radius:50%}
h1{font-size:1.4rem;line-height:1.2;margin:14px 0 8px}
p{margin:0 0 12px;color:#566082}
button,a.b{display:inline-flex;align-items:center;justify-content:center;min-height:48px;padding:0 20px;border:0;border-radius:12px;background:#10152B;color:#fff;font:700 16px system-ui,sans-serif;cursor:pointer;text-decoration:none;margin-top:6px}
a{color:#2E57FF;font-weight:600}
@media (prefers-color-scheme:dark){body{background:#0A0F24;color:#EAEEFF}main{background:#131A36;border-color:#283160}p{color:#9DA6CC}button,a.b{background:#FFD84D;color:#2A2100}a{color:#7F99FF}}
</style></head><body><main><img src="/assets/puma-icono-192.png" alt=""><h1>${titulo}</h1>${cuerpo}</main></body></html>`,
  { status: estado, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } });
