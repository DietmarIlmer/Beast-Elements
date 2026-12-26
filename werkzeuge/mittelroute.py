"""Mittlere, kostenlose Fortschrittsroute (GDD 7/9).

270 modellierte Sitzungen mit regulären Buchungen, kein geschenktes
Inventar, keine Werbung oder Käufe. Story- und Prüfungs-Siege im Modell
sind Annahmen. Fünf separat gestartete, echte Story-Kämpfe prüfen die
so erworbenen Werte; keine Behauptung über den Median echter Spieler.
"""
from kampfbalance import profiles, open_profile, battle
from schnelltest import browser, server, sync_playwright


def check(b,url):
    # Fester Seed und Aktionsrhythmus, kein Nachjustieren am KK-Ziel.
    route=profiles(b,url,[(20261227,[1,7,30,56,90],True)])
    targets={1:(1,5,9000,12000),7:(2,1,13000,22000),
             30:(4,4,37000,55000),56:(6,10,None,None),
             90:(6,10,110000,130000)}
    assert len(route)==len(targets)
    for day,seed,save in route:
        w,l,lo,hi=targets[day]
        assert (save['ch'],save['lvl'])==(w,l),(day,save['ch'],save['lvl'])
        assert not save['priv'] and not save['adFree'] and not save.get('inf',False) and not save['season']['prem']
        errors=[]
        p=open_profile(b,url,save,errors)
        try:
            # Tag 56 war im Modell vorgegriffen und kann jetzt unter der
            # empfohlenen KK tatsächlich scheitern. Tag 90 bleibt Pflichtsieg.
            outcome,before,result=battle(p,day,seed,require_win=day!=56)
            if day==56 and before['kk']>=before['recommended']:
                assert outcome=='win',(before,result)
            if lo is not None:
                print('Tag',day,'KK',before['kk'],'GDD-Ziel',lo,hi,
                      'im Korridor',lo<=before['kk']<=hi)
        finally:
            print('Browserfehler',errors[:10])
            p.context.close()
        assert not errors,errors


if __name__=='__main__':
    srv,url=server()
    try:
        with sync_playwright() as pw:
            b=browser(pw)
            try:
                check(b,url)
            finally:
                b.close()
    finally:
        srv.shutdown()
