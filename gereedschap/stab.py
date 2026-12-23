import asyncio,sys,json
from playwright.async_api import async_playwright
ras,n,elke=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]); pre=sys.argv[4] if len(sys.argv)>4 else ''
src=open('stab.js').read(); meet=src[src.index('const meet'):src.index('w.stage.teken')]
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
        pg=await b.new_page(viewport={'width':300,'height':300}); pg.set_default_timeout(600000)
        await pg.route('**/fonts.g*/**',lambda r:r.abort())
        await pg.goto(f'http://127.0.0.1:8123/app/index.html?stil&raster={ras}'); await pg.wait_for_function('window.__ready===true')
        await pg.evaluate('(async()=>{const w=__w;const F=w.flow,r=w.stage.r;'+meet+'window.__m=meet;w.stage.teken=()=>{};w.stap(1/60);w.stap(1/60);'+pre+'})()')
        for k in range(n//elke):
            print(await pg.evaluate(f'(()=>{{for(let i=0;i<{elke};i++){{__w.flow.stap()}}return __m()}})()'),flush=True)
        await b.close()
asyncio.run(main())
