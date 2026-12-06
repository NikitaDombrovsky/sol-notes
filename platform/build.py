"""Generate the mobile and desktop application shell from the existing SOL editor."""
from pathlib import Path
import json, zipfile
from PIL import Image, ImageDraw
root=Path(__file__).resolve().parent.parent
platform=root/'platform'
site=root/'release'/'mobile'
site.mkdir(exist_ok=True,parents=True)
html=(root/'SOL_Knowledge_Graph.html').read_text()
start=html.index('const hosted=')
end=html.index('if(hosted){',start)
html=html[:start]+(platform/'cloud.js').read_text()+html[end:]
html=html.replace('if(hosted){\n try','if(hosted){\n try').replace("catch{document.querySelector('#accountInfo').textContent='Сервер SOL недоступен. Обновите страницу после запуска сервера.'","catch(err){document.querySelector('#accountInfo').textContent='Ошибка подключения Supabase: '+err.message;document.querySelector('#dismiss').onclick=()=>location.reload();document.querySelector('#dismiss').textContent='Повторить'")
html=html.replace('Для входа запустите node server.mjs из папки проекта и откройте http://127.0.0.1:8765','Подключите проект Supabase для синхронизации. До входа заметки сохраняются на устройстве.').replace('<label>Логин<input name="login"','<label>Email<input type="email" name="login"')
html=html.replace('</form></dialog>','''</form><form id="cloudForm"><details><summary>Настройки подключения</summary><label>Project URL<input required type="url" name="url" placeholder="https://….supabase.co"></label><label>Publishable key<input required name="key" placeholder="sb_publishable_…"></label><button>Подключить Supabase</button><p id="cloudError" role="status"></p></details></form></dialog>''')
html=html.replace('dialog.showModal();\n};',"cloudForm.hidden=!!account;if(config){cloudForm.elements.url.value=config.url;cloudForm.elements.key.value=config.key}dialog.showModal();\n};")
html=html.replace("function readGraphPositions(){try","function readGraphPositions(){if(account)return account.positions;try").replace("try{localStorage.setItem(GRAPH_POS_KEY","if(account){if(JSON.stringify(pos)!==JSON.stringify(account.positions)){account.positions=pos;safePersist()}return}try{localStorage.setItem(GRAPH_POS_KEY")
import base64
sdk=base64.b64encode((platform/'supabase.js').read_bytes()).decode()
html=html.replace('<script>', '<script src="data:text/javascript;base64,'+sdk+'"></script>\n<script>',1)
html=html.replace('</head>','<meta name="theme-color" content="#19191e"><link rel="manifest" href="app.webmanifest"><link rel="apple-touch-icon" href="icon-192.png"></head>')
(site/'index.html').write_text(html.replace('</body>',"""<script>if('serviceWorker' in navigator&&location.protocol==='https:'&&location.hostname!=='sol.invalid')navigator.serviceWorker.register('./sw.js');</script></body>"""))
for size in (192,512):
 im=Image.new('RGB',(size,size),'#19191e');d=ImageDraw.Draw(im);c=size//2;r=size//3
 d.polygon([(c,c-r),(c+r,c),(c,c+r),(c-r,c)],fill='#b6a4ed');d.rectangle((c-r//3,c-r//3,c+r//3,c+r//3),fill='#19191e');im.save(site/f'icon-{size}.png')
(site/'app.webmanifest').write_text(json.dumps(dict(name='SOL — Заметки',short_name='SOL',start_url='./index.html',display='standalone',background_color='#19191e',theme_color='#19191e',icons=[dict(src=f'icon-{i}.png',sizes=f'{i}x{i}',type='image/png') for i in (192,512)]),ensure_ascii=False))
(site/'sw.js').write_text("""const shell=['./index.html','./app.webmanifest','./icon-192.png','./icon-512.png'];
const cache='sol-shell-'+new URL(self.registration.scope).pathname+'-VERSION';
self.oninstall=e=>e.waitUntil(caches.open(cache).then(c=>c.addAll(shell)));
self.onactivate=e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith(cache.slice(0,-16))&&k!==cache).map(k=>caches.delete(k)))));
self.onfetch=e=>{if(e.request.mode==='navigate'&&new URL(e.request.url).origin===location.origin)e.respondWith(fetch(e.request).catch(()=>caches.open(cache).then(c=>c.match('./index.html'))));else if(shell.some(p=>new URL(p,self.registration.scope).href===e.request.url))e.respondWith(caches.open(cache).then(c=>c.match(e.request)).then(hit=>hit||fetch(e.request)))};
""".replace('VERSION',__import__('hashlib').sha256(html.encode()).hexdigest()[:16]))
with zipfile.ZipFile(root/'release'/'SOL-mobile-web.zip','w',zipfile.ZIP_DEFLATED) as z:
 for f in site.iterdir():z.write(f,f.name)
