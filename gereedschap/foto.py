import asyncio,base64,json
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
        g=await b.new_page(viewport={'width':900,'height':700}); g.on('pageerror',lambda e:print('[err]',e)); await g.route('**/fonts.g*/**',lambda r:r.abort())
        await g.goto('http://127.0.0.1:8123/app/index.html?stil&raster=test'); await g.wait_for_function('window.__ready===true',timeout=120000)
        f=await g.evaluate("(async()=>{const w=window.__w;for(const k in w.foto)delete w.foto[k];await w.maakFotos(true);return w.foto})()")
        for k,v in f.items(): open(f'/home/claude/app/assets/foto/{k}.jpg','wb').write(base64.b64decode(v.split(',')[1]))
        print(len(f)); await b.close()
asyncio.run(main())
