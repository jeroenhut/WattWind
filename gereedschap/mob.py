# Telefoonproef: mob.py naam [breedte hoogte]; maakt schermafbeeldingen en controleert raakvlakken en gebaren
import asyncio,sys,json
from playwright.async_api import async_playwright
U=sys.argv[1]; W,H=(int(x) for x in (sys.argv[2:4] or (390,780)))
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    c=await b.new_context(viewport={'width':W,'height':H},device_scale_factor=2,is_mobile=True,has_touch=True,locale='nl-NL'); g=await c.new_page(); F=[]; g.on('pageerror',lambda e:F.append(str(e)[:300])); await g.route('**/fonts.g*/**',lambda r:r.abort())
    g.on('console',lambda m:m.type=='error' and 'ERR_' not in m.text and F.append(m.text[:200])); await g.goto('http://127.0.0.1:8123/app/index.html?stil&raster=test'); await g.wait_for_function('window.__ready===true',timeout=60000); await g.wait_for_timeout(700)
    n=0; klein={}
    async def s(naam):
        nonlocal n; await g.wait_for_timeout(450); await g.evaluate("(()=>{const w=__w;w.stage.reis&&(w.stage.reis.k=.999);for(let i=0;i<3;i++)w.stap(.016)})()"); await g.screenshot(path=f'/tmp/m_{U}_{n:02d}_{naam}.png'); n+=1
        for x in await g.evaluate("[...document.querySelectorAll('button,input,select')].filter(e=>e.offsetParent&&!e.closest('[inert]')&&getComputedStyle(e).pointerEvents!=='none').map(e=>{const r=e.getBoundingClientRect();return [e.id||e.getAttribute('aria-label')||e.textContent.trim().slice(0,18),Math.round(r.width),Math.round(r.height)]}).filter(x=>x[2]<36||x[1]<36)"): klein[x[0]]=x[1:]
    st=lambda: g.evaluate("[__w.mob.tab,__w.mob.stand,document.getElementById('blad').offsetHeight]")
    await s('start')
    for t in ('fiets','wielen','renner','houding','weer','uitkomst'): await g.tap('#tab-'+t); await s(t)
    await g.tap('#tab-uitkomst'); await g.wait_for_timeout(400); print('dicht:',await st())
    await g.tap('#zweef [data-k=camera]'); await s('camera'); await g.tap('#standen button:nth-child(2)'); await g.tap('#zweef [data-k=lagen]'); await g.tap('#lagen button:nth-child(2)'); await s('lagen'); await g.touchscreen.tap(60,H*.62); print('venster dicht:',await g.evaluate("!document.getElementById('beeld').dataset.open")); await g.evaluate("__w.B.druk=false;__w.lagen();__w.beeldknoppen()")
    # wijziging geeft verschil in de balk
    await g.tap('#tab-wielen'); await g.wait_for_timeout(400); await g.tap('.kaart.wiel >> nth=2'); await g.wait_for_timeout(900); print('verschil:',await g.evaluate("[...document.querySelectorAll('.verschil')].map(e=>e.textContent)")); await s('verschil')
    # sleepgebaar
    if H>W:
        k=await g.locator('.bladkop h2').bounding_box(); x,y=k['x']+10,k['y']+10; await g.mouse.move(x,y); await g.mouse.down(); 
        for i in range(8): await g.mouse.move(x,y-i*40); await g.wait_for_timeout(20)
        await g.mouse.up(); await g.wait_for_timeout(450); print('na omhoog slepen:',await st())
        k=await g.locator('.bladkop h2').bounding_box(); y=k['y']+10; await g.mouse.move(x,y); await g.mouse.down()
        for i in range(12): await g.mouse.move(x,y+i*55); await g.wait_for_timeout(12)
        await g.mouse.up(); await g.wait_for_timeout(450); print('na omlaag vegen:',await st())
    # snelheid als doel, eerste tik zonder toetsenbord
    await g.tap('#vermogen .veld:nth-child(2)'); await g.wait_for_timeout(200); print('doel:',await g.evaluate("[__w.S.doel,document.activeElement.id||document.activeElement.tagName]")); await g.tap('#snel'); print('tweede tik:',await g.evaluate("document.activeElement.id")); await g.keyboard.type('40'); await g.keyboard.press('Enter'); await g.wait_for_timeout(200); print('40 km/u kost',await g.input_value('#watt')); await s('snelheid')
    # zoeken en kiezen
    await g.tap('#tab-fiets'); await g.wait_for_timeout(400); await g.tap('#zoekfiets'); await g.keyboard.type('cervelo'); await s('zoeken'); await g.keyboard.press('Enter'); await g.tap('.kaart.fiets >> nth=0'); await g.wait_for_timeout(1500); print('gekozen:',await g.evaluate("[__w.S.fiets,__w.mob.stand]")); await s('gekozen')
    await g.evaluate("__w.B.zoek='';__w.paneel()"); await g.tap('.chips button:nth-child(6)'); await s('gravel')
    await g.tap('#tab-renner'); await g.tap('#paneel .seg button:nth-child(2)'); await s('staand'); await g.evaluate("document.getElementById('lengte').scrollIntoView({block:'center'})"); a=await g.evaluate("__w.S.lengte"); await g.tap('.stapje[aria-label="Lengte hoger"]'); print('stapje:',a,await g.evaluate("__w.S.lengte")); await s('schuif'); await g.evaluate("__w.zetModus('rij')"); await s('rij')
    await g.tap('#tab-uitkomst'); await g.wait_for_timeout(300); await g.evaluate("document.getElementById('hoe').click()"); await s('uitleg'); await g.evaluate("document.getElementById('venster').close()")
    await g.tap('#taal [data-taal=en]'); await g.tap('#tab-fiets'); await s('engels')
    await c.pages[0].set_viewport_size({'width':1300,'height':850}); await g.wait_for_timeout(600); await s('breed'); print('terug naar breed:',await g.evaluate("[document.getElementById('paneel').parentElement.id,document.getElementById('tabs').parentElement.id,document.getElementById('legenda').parentElement.id,document.documentElement.className]"))
    print('KLEIN',json.dumps(klein,ensure_ascii=False)); print('FOUTEN',F); await b.close()
asyncio.run(main())
