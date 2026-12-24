from tempfile import TemporaryDirectory
from schnelltest import server,browser,sync_playwright
srv,url=server()
with sync_playwright() as pw, TemporaryDirectory() as out:
 b=browser(pw)
 t=b.new_page(viewport={'width':390,'height':844},has_touch=True,is_mobile=True,reduced_motion="reduce")
 errors=[]
 def fail(*msg):
    errors.append(msg);print(*msg)
 t.on('pageerror',lambda e: fail('ERR',e.stack[:480]))
 t.on('console',lambda m:fail('CONSOLE',m.text[:135]) if m.type=='error' else None)
 t.on('response',lambda r:fail('HTTP',r.status,r.url[:155]) if r.status>=400 else None)
 t.route('https://fonts.googleapis.com/**',lambda r:r.fulfill(content_type='text/css',body=''))
 t.goto(url,wait_until='domcontentloaded')
 t.wait_for_function('window.BEMETA')
 run=t.evaluate
 run("""()=>{window.q=s=>document.querySelector(s);window.c=s=>q(s).click();window.go=(tab,asub)=>{q('#scrim')?.click();S.tab=tab;if(asub)S.asub=asub;BEMETA.render()};window.m=k=>{q('#scrim')?.click();BEMETA.MODALS[k]()};window.__noAnim=true;
 c('#picks .pick:nth-child(3)');c('#pickGo');q('#tSkip')?.click();window.S=BEMETA.S;
 Object.assign(S,{ch:5,lvl:1,lv:23,gold:999999,stones:600,dia:6000,offline:Date.now()-2450000});S.guild.coins=3000;
 S.weapon.gems=[{n:'Rubin',lv:2},null];S.weapon.bon=['Krit +3 %'];S.weapon.n='Blitzstab';S.weapon.el='blitz';S.compOwn.libelle=1;S.essenz=245;S.weapon.rar=4;S.gems.Saphir=1;
 S.dailies[1][1]=3;S.guild.campClaims[0]=true;go('home')}""")
 def snap(name,js):
    run('()=>{'+js+'}')
    t.wait_for_timeout(330)
    checks=run(r"""()=>{let root=q('#reveal')||q('#scrim')||q('#view'),a=[...root.querySelectorAll('*')].filter(e=>e.clientWidth&&!e.children.length&&e.innerText?.trim()&&e.scrollWidth>e.clientWidth+2).map(e=>[e.className,e.innerText.slice(0,23),e.scrollWidth-e.clientWidth]);return [a.slice(0,8),root.innerText.match(/\p{Emoji_Presentation}/gu),q('#upcoming summary')?.innerText]}""")
    print(name,checks)
    assert not checks[0] and not checks[1],name
    t.screenshot(path=out+'/'+name+'.png')
 snap('home','')
 snap('hero',"c('#friend')")
 snap('future',"c('#upcoming summary');q('#upcoming').scrollIntoView()")
 snap('book',"c('[data-a=buch]');q('.bookGallery').scrollIntoView()")
 snap('gems',"c('[data-a=juwel]')")
 snap('weapon',"""c('[data-a=ruest]');c('[data-g=w]');q('.weaponElements').scrollIntoView({block:'center'})""")
 snap('compare',"c('#reroll')")
 assert run("getComputedStyle(q('#reforgeKeep')).color==='rgb(255, 244, 219)'")
 snap('socket',"c('#reforgeKeep');c('[data-s=\"1\"]')")
 snap('adventure',"go('home');m('modi')")
 snap('tech',"go('gilde');c('[data-k=tech]')")
 assert run("document.querySelectorAll('[data-tc]').length===6")
 snap('tasks',"c('[data-tc=buildGold]');go('gilde');c('[data-k=aufg]')")
 assert run("q('[data-camp]').dataset.camp==='1'&&S.guild.tech.buildGold===1")
 snap('pools',"go('zieh')")
 assert run("document.querySelectorAll('.pcard.bn').length===3")
 snap('gear',"""c('[data-pool=begl]');q('[data-p=waffe]').scrollIntoView()""")
 snap('prize',"""c('[data-p=waffe]')""")

 assert run("S.dia===5850&&(Object.values(S.bp).length>6||Object.values(S.bp).some(b=>b.fr===6))")
 snap('offline',"q('#rvOk')?.click();q('#rvOk')?.click();q('#rewardDone')?.click();go('home');m('offline')")
 assert run("q('.off-rw').innerText.includes('Schmiedehämmer')")
 snap('slots',"m('glueck');q('#buyM').scrollIntoView({block:'center'})")
 snap('comp',"m('begl')")
 snap('essence',"c('#call button');q('#cdL1').scrollIntoView({block:'center'})")
 assert run("q('#cdL1 img').src.includes('mat_essence')")
 snap('blueprint',"go('zieh');c('[data-pool=bau]');q('[data-p=bau]').scrollIntoView()")
 run('''()=>{go('home');S.guild.tech={krallen:2,fell:1,beute:1,dorf:0};BEMETA.saveGame()}''')
 t.reload(wait_until='domcontentloaded')
 t.wait_for_function('window.BEMETA')
 assert run('''()=>{const t=BEMETA.S.guild.tech;return t.krallen===2&&t.fell===1&&t.beute===1&&t.tower===0&&t.reaction===0&&t.buildGold===0}''')
 assert not errors,errors
 print('OK')
 b.close()
srv.shutdown()
