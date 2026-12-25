"""GDD 8/9 – alle Vergleiche laufen im lokalen Testprofil ohne externe Käufe."""
from schnelltest import browser, server, sync_playwright

POOLS = dict(held=100, begl=100, fa=10, waffe=100, bau=50)

INIT = """()=>{
  window.q=s=>document.querySelector(s);
  window.tap=s=>{const b=q(s);if(!b)throw Error(s);b.click()};
  window.S=BEMETA.S;
  window.saved=()=>JSON.parse(localStorage.be_meta_v1);
  window.__noAnim=true;
  window.drawPage=()=>{S.tab='zieh';BEMETA.render()};
  window.pool=k=>{
    if(!q('.bn-'+k))tap('[data-pool='+k+']');
    return q('.bn-'+k);
  };
  window.draw=(k,n=1,r=.999)=>{
    pool(k);
    const original=Math.random;
    try{
      Math.random=()=>r;
      tap('[data-p='+k+'][data-n="'+n+'"]');
      const el=q('#reveal');
      if(!el)throw Error('Kein Ergebnis für '+k);
      const results=n===1?[el.querySelector('.spiritTitle b').textContent]:
        Array.from(el.querySelectorAll('.prize small'),b=>b.textContent);
      tap('#rvOk');
      return results;
    }finally{Math.random=original}
  };
}"""


def test(p,url):
    run=p.evaluate
    def ready():
        p.wait_for_function('window.BEMETA&&window.BE3D?.ready',timeout=120000)
        run(INIT)
    p.goto(url,wait_until='domcontentloaded')
    ready()
    run("""()=>{
      tap('#picks .pick');tap('#pickGo');q('#tSkip')?.click();q('#scrim')?.click();
      Object.assign(S,{ch:4,lv:25,faT:100,ticketsH:100,ticketsB:100,ticketsBP:100,dia:30000});
      drawPage();
      window.originalSave=structuredClone(S);
      window.reset=()=>{for(const key of Object.keys(S))if(!(key in originalSave))delete S[key];Object.assign(S,structuredClone(originalSave));drawPage()};
    }""")
    assert run('S.pity2')==dict.fromkeys(POOLS,0)
    for width,height in [(360,740),(390,680),(430,932)]:
        p.set_viewport_size(dict(width=width,height=height))
        p.wait_for_timeout(300)
        for k in POOLS:
            state=run("""k=>{
              const b=pool(k),rect=s=>b.querySelector(s).getBoundingClientRect();
              const info=rect('.bn-info'),btns=rect('.bn-btns'),card=b.getBoundingClientRect();
              return [info.bottom<=btns.top,btns.bottom<=card.bottom+1,
                !!b.querySelector('.drawOdds').textContent.includes('%'),
                b.querySelector('.drawDuplicate').innerText.includes('Fragmente'),
                [...b.querySelectorAll('button')].every(x=>x.offsetHeight>=44&&x.offsetWidth>=44),
                // Das dekorative Artwork darf am Kartenrand angeschnitten werden.
                ...[...b.querySelectorAll('.bn-info,.bn-t,.drawOdds,.drawDuplicate,button,.zbtn small')].map(x=>{
                  const r=x.getBoundingClientRect();
                  return r.left>=card.left-1&&r.right<=card.right+1&&x.scrollWidth<=x.clientWidth+1
                    ?true:x.className+' '+[r.left,r.right,x.scrollWidth,x.clientWidth].join('/');
                })];
            }""",k)
            assert all(v is True for v in state),(width,k,state)
        print(width,'px – Kosten, Chancen, Duplikatregeln und Touchflächen')
    p.set_viewport_size(dict(width=390,height=844))
    for k,limit in POOLS.items():
        # Aus demselben Profil zehn Einzelzüge und einen Zehnerzug ausführen.
        prepare="""([k,n])=>{
          reset();S.pity2[k]=n-3;
          S.weapon.rar=4;
          S.bp.kanone={st:1,fr:0};S.bp.jade={st:1,fr:0};
          S.fa.dolch={q:1,st:0,fr:0};
          S.owned.biber=1;S.compOwn.falke=1;
          S.zl[k==='fa'?'held':k]=18;
          S.pz.fa=38;
          drawPage();
        }"""
        snapshot="""()=>{
          const s=saved();
          return [s.pity2,s.zl,s.pz,s.fa,s.bp,s.owned,s.hfr,s.compOwn,s.cfr,
                  s.weapon,s.essenz,s.stones,s.ticketsH,s.ticketsB,s.ticketsBP,s.faT,s.dia];
        }"""
        run(prepare,[k,limit])
        single=[]
        for i in range(10):
            if i==2:
                assert run("k=>pool(k).querySelector('.drawOdds').innerText.includes('100')",k)
                run("k=>tap('[data-o='+k+']')",k)
                rates=run("""Array.from(document.querySelectorAll('.zc-h .num'),e=>
                    parseFloat(e.textContent.replace(',','.')))""")
                assert abs(sum(rates)-100)<.01 and rates[0]==0,(k,rates)
                run("tap('#scrim')")
            single.extend(run("k=>draw(k)",k))
        expected=run(snapshot)
        run(prepare,[k,limit])
        multi=run("k=>draw(k,10)",k)
        assert multi==single and len(multi)==10,(k,single,multi)
        assert run(snapshot)==expected,k
        assert run('S.pity2')=={key:7 if key==k else 0 for key in POOLS},k
        assert multi[2]==('Legendär' if k=='bau' else 'Episch'),(k,multi)
        assert run(dict(
            held='S.hfr.biber===10&&S.ticketsH===90',
            begl='S.cfr.falke===90&&S.essenz===45&&S.ticketsB===90',
            fa='S.fa.dolch.fr===120&&S.faT===90',
            waffe='S.bp.kanone.fr===6&&S.stones===30&&S.dia===28500',
            bau='S.bp.jade.fr===6&&S.ticketsBP===90')[k]),k
        run("k=>draw(k,1,0)",k)
        assert run("k=>saved().pity2[k]===0",k),k
        print(k,'Grenze',limit,'Einzel- und Zehnerzüge gleich, Duplikat und früher Treffer OK')

    run("""reset();S.pz.fa=0;S.fa={};drawPage()""")
    assert run("draw('fa',10)")==['Selten']*9+['Episch']
    assert run("S.fa.dolch.q===1&&S.fa.dolch.fr===80&&S.pity2.fa===0")
    run("S.pity2.fa=9;drawPage()")
    assert run("draw('fa',1,0)")==['Mythisch']
    run("S.pity2.waffe=99;S.pity2.bau=49;S.weapon.rar=4;drawPage()")
    assert run("draw('waffe')")==['Episch']
    assert run("S.bp.kanone.st===1&&S.stones===3&&S.pity2.bau===49")
    run("reset();S.pity2.waffe=99;drawPage()")
    assert run("draw('waffe')")==['Episch']
    assert run("S.weapon.rar===3&&S.stones===0")
    run("reset();S.ticketsBP=8;S.dia=240;drawPage();pool('bau');tap('[data-p=bau][data-n=\"10\"]')")
    assert run("!!q('#bpPay')&&S.dia===240&&S.ticketsBP===8&&!S.pity2.bau")
    run("tap('#scrim');tap('[data-p=bau][data-n=\"10\"]');window.pay=q('#bpPay');pay.click();pay.click()")
    assert run("S.dia===0&&S.ticketsBP===0&&S.zl.bau===10")
    run("""tap('#rvOk');reset();S.pz.fa=42;S.pity2={held:33,begl:91,waffe:98,bau:47};BEMETA.saveGame()""")
    p.reload(wait_until='domcontentloaded')
    ready()
    run("drawPage()")
    assert run('S.pity2')==dict(held=33,begl=91,fa=9,waffe=98,bau=47)
    assert run("draw('fa')")==['Episch']
    run("draw('fa');pool('bau');pool('begl');BEMETA.saveGame()")
    p.reload(wait_until='domcontentloaded')
    ready()
    run("drawPage()")
    assert run('S.pity2')==dict(held=33,begl=91,fa=1,waffe=98,bau=47)
    print('Garantie ohne Abwertung, Ersatzplan, Kostenbestätigung und Spielstand nach Reload OK')


if __name__=='__main__':
    srv,url=server()
    try:
        with sync_playwright() as pw:
            b=browser(pw)
            p=b.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
            errors=[]
            p.on('pageerror',lambda e: errors.append(str(e)))
            p.on('console',lambda m: errors.append(m.text) if m.type=='error' else None)
            p.on('response',lambda r: errors.append((r.status,r.url)) if r.status>=400 else None)
            try:
                test(p,url)
            finally:
                print('Browserfehler',errors)
                b.close()
            assert not errors
    finally:
        srv.shutdown()
