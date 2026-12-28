import asyncio, datetime, json, base64
from playwright.async_api import async_playwright
B='http://localhost:8777/index.html'
async def main():
    async with async_playwright() as p:
        br=await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']); ctx=await br.new_context(viewport={'width':1366,'height':820}); errs=[]
        a=await ctx.new_page(); a.on('pageerror',lambda e:errs.append(str(e)))
        await a.goto(B+'?bar=modern#tasting'); await a.wait_for_function('(document.getElementById("sync")||{}).textContent.includes("저장됨")',timeout=60000); await a.wait_for_timeout(30000)
        r=await a.evaluate('(async()=>{const d=B3._dbg(); const r=await window.B3Export(d); return r;})()')
        open('/tmp/bake/room.glb','wb').write(base64.b64decode(r['glb'])); json.dump(r['lights'],open('/tmp/bake/lights.json','w'),indent=1)
        print('meshes',r['n'],'lights',len(r['lights']),'errs',errs[:2]); await br.close()
asyncio.run(main())
