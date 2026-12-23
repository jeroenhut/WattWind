import asyncio,re
from playwright.async_api import async_playwright
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    g=await b.new_page(viewport={'width':1300,'height':900},locale='nl-NL'); F=[]; g.on('pageerror',lambda e:F.append(str(e)[:300])); await g.route('**/fonts.g*/**',lambda r:r.abort())
    await g.goto('http://127.0.0.1:8123/app/index.html?stil&raster=test'); await g.wait_for_function('window.__ready===true',timeout=90000)
    await g.evaluate("document.getElementById('laden')?.remove();const w=__w;w.S.gewicht=77")
    print(await g.evaluate("(()=>{const w=__w,q=()=>w.renner.bot('head').toArray().map(x=>x.toFixed(2)).join();const a=q();w.zetModus('staand');const b=q();w.zetModus('fiets');return [a,b,q()]})()"))
    nlv=await g.inner_text('#app'); await g.click('#taal [data-taal=en]'); T=set()
    async def pak():
        T.update((await g.inner_text('body')).split('\n')); T.update(await g.evaluate("[...document.querySelectorAll('[aria-label],[placeholder],[title]')].flatMap(e=>['aria-label','placeholder','title'].map(a=>e.getAttribute(a)||''))"))
        T.update(await g.evaluate("[...document.querySelectorAll('option')].map(e=>e.textContent)"))
    await pak()
    for t in ('wielen','renner','houding','weer','fiets'): await g.evaluate(f"document.getElementById('tab-{t}').click()"); await g.wait_for_timeout(300); await pak()
    await g.evaluate("(()=>{const w=__w;w.D.fietsen.forEach(f=>{const p=document.createElement('p');p.textContent=[f.groep,f.bron].join('. ');p.className='tst';document.body.append(p)})})()"); await g.wait_for_timeout(200); await pak(); await g.evaluate("document.querySelectorAll('.tst').forEach(e=>e.remove())")
    for m in ('staand','rij'): await g.evaluate(f"__w.zetModus('{m}')"); await g.wait_for_timeout(300); await pak()
    await g.evaluate("__w.zetModus('fiets');document.getElementById('bewaar').click();__w.wijzig({houding:'drops',windhoek:40,wind:10},'houding')"); await g.wait_for_timeout(500); await pak()
    await g.screenshot(path='/tmp/en.png')
    for x in ('Add bike',): await g.evaluate("document.getElementById('tab-fiets').click()"); await g.evaluate("[...document.querySelectorAll('.knop')].find(e=>/Add bike/.test(e.textContent)).click()"); await g.wait_for_timeout(200); await pak(); await g.evaluate("document.getElementById('venster').close()")
    await g.evaluate("document.getElementById('hoe').click()"); print((await g.inner_text('#venster'))[:120]); await g.evaluate("document.getElementById('venster').close()")
    r=re.compile(r"\b(de|het|een|van|voor|bij|met|naar|en|niet|maat|geschat|tegen|velg\w*|hoogte|gewicht|vet|vrouw|remgrepen|aan|uit|boven|fiets\w*|wiel\w*|achter|kies|dicht|schatting|standaard|hoek|zijn|km/u)\b",re.I); print('REST',[t for t in sorted(T) if r.search(t.replace('news.de','')) and t not in('Van Rysel',)][:40])
    await g.evaluate("__w.wijzig({houding:'hoods',windhoek:0,wind:0},'houding');document.querySelector('.ops .weg')?.click()"); await g.click('#taal [data-taal=nl]'); await g.evaluate("document.getElementById('tab-renner').click()"); await g.wait_for_timeout(300); a=set(nlv.split('\n')); c=set((await g.inner_text('#app')).split('\n')); print('TERUG verschil',sorted(a^c)[:20]); print('FOUTEN',F); await b.close()
asyncio.run(main())
