"""Design-System und Symbol-Migration: echte Touch-Menüs, SVGs, Zustand und HUD."""
import subprocess
from pathlib import Path
from schnelltest import browser,server,sync_playwright,OUT

ROOT=Path(__file__).resolve().parents[1]

def test(pg,url,w):
    errors=[]
    pg.on('pageerror',lambda e: errors.append(str(e)))
    pg.goto(url)
    pg.tap('#pickGo')
    pg.tap('#tSkip')
    pg.wait_for_function('window.BE3D && BE3D.ready',timeout=60000)
    def ev(s): return pg.evaluate(s)
    def modal(k): ev(f'BEMETA.MODALS.{k}()')
    def back(): pg.tap('#mx')
    def no_emoji():
        # Include hidden rendered DOM: no native glyph in text or accessible labels.
        pg.wait_for_function(r"""()=>{const r=/\p{Extended_Pictographic}|\p{Emoji_Presentation}/u;
         const walk=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let n;
         while(n=walk.nextNode())if(!n.parentElement.closest('script,style,svg,canvas')&&r.test(n.nodeValue))return false;
         return [...document.querySelectorAll('[title],[alt],[aria-label],[placeholder]')].every(e=>['title','alt','aria-label','placeholder'].every(a=>!r.test(e.getAttribute(a)||'')))}""")
        pg.wait_for_function("()=>[...document.querySelectorAll('img.game-icon')].every(e=>e.complete&&e.naturalWidth>0)")
    def nav():
        assert ev("""()=>{const n=document.querySelector('#eventScr .scr-tabs');return [...n.querySelectorAll('button')].every(b=>{const r=b.getBoundingClientRect(),g=b.querySelector('.g').getBoundingClientRect();return r.width>=44&&r.height>=44&&g.left>=r.left&&g.right<=r.right&&g.top>=r.top&&g.bottom<r.bottom})}""")
    # Decode and parse every icon without relying on a network or font.
    if w==360:
        assert ev("""async()=>{const entries=Object.entries(ICON_REGISTRY);if(entries.length<190)return false;
          return (await Promise.all(entries.map(async([key,e])=>{const d=new DOMParser().parseFromString(e.svg,'image/svg+xml');if(d.querySelector('parsererror')||!d.querySelector('linearGradient')||!d.querySelector('[stroke]'))return false;
          const i=new Image();i.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(e.svg);await i.decode();return i.naturalWidth>0&&GameIcon(key,24).includes('data-icon="'+key+'"')}))).every(Boolean)}""")
        # Mutation adapter must handle a single glyph and repeated/adjacent glyphs.
        assert ev("""async()=>{const el=document.createElement('div'),gift=String.fromCodePoint(0x1f381),bolt=String.fromCodePoint(0x26a1);
          document.querySelector('#phone').append(el);el.textContent=gift;await new Promise(r=>setTimeout(r,25));if(el.querySelectorAll('[data-icon]').length!==1)return false;
          el.textContent=gift+bolt+gift+' Test';el.title=gift+' Test';await new Promise(r=>setTimeout(r,25));const ok=el.querySelectorAll('[data-icon]').length===3&&el.textContent===' Test'&&el.title.includes('Geschenk');el.remove();return ok}""")
        # Missing replacement asset must fall back locally, never to an emoji.
        assert ev("""async()=>{const e=ICON_REGISTRY.gift,old=e.assetUrl;e.assetUrl='missing-icon.webp';const p=document.createElement('div');p.innerHTML=GameIcon('gift',24);document.querySelector('#phone').append(p);await new Promise(r=>setTimeout(r,250));const i=p.querySelector('img'),ok=i.complete&&i.naturalWidth>0&&i.src.startsWith('data:image/svg+xml');p.remove();if(old)e.assetUrl=old;else delete e.assetUrl;return ok}""")
        assert ev("""async()=>{const c=document.createElement('canvas'),ctx=c.getContext('2d');c.width=c.height=64;await new Promise(r=>{if(GameIcons.draw(ctx,'tower',32,32,60,r))r()});return GameIcons.draw(ctx,'tower',32,32,60)&&ctx.getImageData(32,32,1,1).data[3]>0}""")
    no_emoji()
    assert ev("""()=>[...document.querySelectorAll('#nav .tab')].every(b=>{const r=b.getBoundingClientRect(),t=[...b.childNodes].find(n=>n.nodeType===3&&n.textContent.trim());if(!t)return true;const range=document.createRange();range.selectNode(t);const q=range.getBoundingClientRect();return range.getClientRects().length===1&&q.left>=r.left-1&&q.right<=r.right+1})""")
    assert ev("""()=>getComputedStyle(document.getElementById('quitBtn')).backgroundImage.includes('rgb(163, 63, 55)')""")
    ev("BEMETA.S.tab='ausr';BEMETA.S.asub='ruest';BEMETA.S.gear[0].rar=2;BEMETA.S.gear[0].bon=['Krit +3 %'];BEMETA.render()")
    assert ev("""()=>{let a=['forge','allUp','stashB','statsB'].map(k=>document.getElementById(k)),cols=a.map(e=>getComputedStyle(e).getPropertyValue('--be-action-top').trim());return a.every(e=>e.getBoundingClientRect().height>=44)&&cols[0]!==cols[1]&&cols[2]===cols[3]&&cols[2]!==cols[0]}""")
    pg.screenshot(path=str(Path(OUT)/f'sprint2_ausr_{w}.png'))
    pg.tap('[data-g="0"]')
    assert not pg.locator('#mbody select').count()
    pg.tap('#reforgeSlot')
    assert pg.is_visible('#reforgeOptions')
    pg.locator('#reforgeOptions button').first.tap()
    assert not pg.is_visible('#reforgeOptions') and pg.locator('#reforgeSlot').get_attribute('aria-expanded')=='false'
    back()
    pg.tap('[data-x=cost]')
    no_emoji()
    for key in ['aura','gold','crystal']:
        assert pg.locator(f'#mbody [data-icon="cosmetic-{key}"]').count()
    pg.screenshot(path=str(Path(OUT)/f'sprint2_kostuem_{w}.png'))
    back()
    modal('rad')
    s=pg.locator('#wSkip')
    old=s.get_attribute('aria-checked')
    assert s.get_attribute('role')=='switch' and s.bounding_box()['height']>=44
    assert pg.locator('#mbody input[type=checkbox]').count()==0
    s.tap()
    assert s.get_attribute('aria-checked')!=old
    assert ev("JSON.parse(localStorage.be_meta_v1).wheel.skip")==(old=='false')
    no_emoji()
    pg.screenshot(path=str(Path(OUT)/f'sprint2_rad_{w}.png'))
    back();modal('rad')
    assert pg.locator('#wSkip').get_attribute('aria-checked')!=old
    back()
    ev("BEMETA.S.tab='shop';BEMETA.render()")
    pg.tap('[data-s=dia]')
    no_emoji()
    assert set(pg.locator('.diamond-shop [data-icon]').evaluate_all("es=>es.map(e=>e.dataset.icon)"))=={'diamond-small','diamond-pouch','diamond-chest','diamond-vault'}
    pg.screenshot(path=str(Path(OUT)/f'sprint2_diamanten_{w}.png'))
    modal('events');pg.tap('[data-ev=pay]');no_emoji();nav()
    pg.screenshot(path=str(Path(OUT)/f'sprint2_event_{w}.png'))
    pg.tap('#evX')
    if pg.locator('#mx').is_visible():back()
    modal('arena');nav();no_emoji()
    pg.tap('[data-at=liga]');no_emoji();nav()
    pg.tap('[data-at=shop]');no_emoji();nav()
    pg.screenshot(path=str(Path(OUT)/f'sprint2_arena_{w}.png'))
    pg.tap('#aX')
    ev("BEMETA.S.tab='fa';BEMETA.render()")
    pg.locator('.fa-grid .fa-c').first.tap()
    no_emoji()
    assert ev("""()=>{const r=document.querySelector('.fd-list .fd-r'),b=getComputedStyle(r);return b.color==='rgb(246, 238, 213)'&&b.backgroundImage.includes('rgb(23, 40, 51)')||b.color==='rgb(246, 238, 213)'&&b.backgroundImage.includes('rgb(25, 61, 55)')}""")
    assert ev("""()=>{const b=getComputedStyle(document.querySelector('#mbody')),e=getComputedStyle(document.querySelector('.skillEffect')),p=getComputedStyle(document.querySelector('.skillPower'));return b.backgroundImage.includes('rgb(21, 28, 48)')&&e.color==='rgb(246, 238, 213)'&&p.color==='rgb(165, 232, 202)'}""")
    pg.screenshot(path=str(Path(OUT)/f'sprint2_fa_{w}.png'))
    back()
    for tab in ['fa','zieh','unter','gilde','home']:
        ev(f"BEMETA.S.tab='{tab}';BEMETA.render()")
        no_emoji()
    assert not errors,errors
    print(w,'Icon-Migration, Materialien, Custom-Auswahl, Switch, Kosmetik, Diamanten und Navigation OK',flush=True)

if __name__=='__main__':
    # Any reintroduced native emoji literal in the active app is a failure.
    subprocess.run(['node','-e',r"""const fs=require('fs');const files=['index.html',...fs.readdirSync('.').filter(s=>s.endsWith('.css')),...fs.readdirSync('js').filter(s=>s.endsWith('.js')).map(s=>'js/'+s)];for(const p of files)if(/[\p{Extended_Pictographic}\p{Emoji_Presentation}]/u.test(fs.readFileSync(p,'utf8')))throw Error('Emoji literal: '+p);"""],cwd=ROOT,check=True)
    srv,url=server()
    with sync_playwright() as p:
        b=browser(p)
        for w in (360,390,430):
            ctx=b.new_context(viewport={'width':w,'height':int(w*2.15)},device_scale_factor=1,is_mobile=True,has_touch=True)
            test(ctx.new_page(),url,w)
            ctx.close()
        b.close()
    srv.shutdown()
