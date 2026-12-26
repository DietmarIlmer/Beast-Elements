"""Vergleich zweier unveränderter Gratis-Kampagnendiagnosen (GDD 2/4/5/7).
Aufruf: python3 werkzeuge/kampagnenvergleich.py BASIS.json KANDIDAT.json
Nur Auswertung, keine Spielstands- oder Kampfänderungen.
"""
import argparse
import json
from pathlib import Path


def boss_duration(row):
    """Früherer Benchmark misst bis Kampfende; neuer bis zum realen Boss-Kill."""
    phases = [p for p in row['phases'] if not p['mini']]
    if not phases or row['state'] != 'win':
        return None
    return round((row.get('finalBossEnd') or row['seconds']) - phases[0]['t'], 1)


def metrics(data):
    fights = data['story']
    wins = [r for r in fights if r['state'] == 'win']
    bosses = {r['level']: r for r in wins if r['level'].endswith('-10')}
    stress = {r['level']: r for r in data['stress']}
    def shares(rows):
        dmg = {k: sum(r['damage'][k] for r in rows) for k in ('hero', 'tower', 'reaction', 'guard')}
        total = sum(dmg.values()) or 1
        return {k: round(v / total * 100, 2) for k, v in dmg.items()}
    return {
        'wins': len(wins),
        'attempts': len(fights),
        'finish': wins[-1]['day'] if data['final']['complete'] else None,
        'kk90': data['final']['kk'],
        'share': shares(fights),
        'win_share': shares(wins),
        'lost_at': [{'level': r['level'], 'day': r['day'], 'kk': r['kk'], 'req': r['req'], 'state': r['state']}
                    for r in fights if r['state'] != 'win'],
        'wall_hits': sum(r['wallHits'] > 0 for r in fights),
        'late_rounds': sum(int(r['level'].split('-')[0]) >= 4 for r in fights),
        'late_wall_hits': sum(int(r['level'].split('-')[0]) >= 4 and r['wallHits'] > 0 for r in fights),
        'base_hits': sum(r['baseHits'] > 0 for r in fights),
        'under_kk_losses': sum(r['state'] == 'lose' and r['kk'] < r['req'] for r in fights),
        'bosses': {k: {'duration': boss_duration(r),
                       'phases': [(p['phase'],p['hp']) for p in r['phases'] if not p['mini']],
                       'hazards': r['hazards'], 'warning_min': r['warningMin'],
                       'base': r['base'], 'base_min': r['baseMin'],
                       'wall': r['wall'], 'wall_min': r['wallMin'],
                       'kk': r['kk'], 'req': r['req'],
                       'day': r['day'], 'round_seconds': r['seconds']}
                    for k, r in bosses.items()},
        'stress': {k: {'state': r['state'], 'kk': r['kk'], 'req': r['req'],
                       'knockouts': r['stationKnockouts'], 'base': r['base'], 'started': r['stationStarted']}
                   for k, r in stress.items()},
        'stress_pre_boss': len(data.get('stressPreBoss',[])),
        'errors': data['errors'],
    }


def acceptance(m):
    shares = m['share']
    bosses = list(m['bosses'].values())
    stationary_wins = [r for r in m['stress'].values() if r['state'] == 'win']
    return {
        '60 Story-Siege ohne Browserfehler': m['wins'] == 60 and not m['errors'],
        'Gratis-Finale Tag 70–90': m['finish'] is not None and 70 <= m['finish'] <= 90,
        'Held 35–50 %': 35 <= shares['hero'] <= 50,
        'Türme 25–35 %': 25 <= shares['tower'] <= 35,
        'Reaktionen 20–30 %': 20 <= shares['reaction'] <= 30,
        'Sechs Bosskämpfe 25–45 s': len(bosses) == 6 and all(b['duration'] is not None and 25 <= b['duration'] <= 45 for b in bosses),
        'Alle sechs Phasen + Umwelt + Warnzeit': len(bosses) == 6 and all(
            [x[0] for x in b['phases']] == [1, 2, 3] and
            abs(b['phases'][1][1] - 70) <= .1 and abs(b['phases'][2][1] - 35) <= .1 and
            b['hazards'] >= 3 and b['warning_min'] is not None and b['warning_min'] >= .8
            for b in bosses),
        'Stillstehen 0/6 (höchstens 1 bei ≥125 % KK)': len(m['stress']) == 6 and all(r['started'] for r in m['stress'].values()) and (
            not stationary_wins or len(stationary_wins) == 1 and
            stationary_wins[0]['kk'] >= 1.25 * stationary_wins[0]['req']),
        'Palisadendruck (≥1/3 der Versuche in Welt 4–6), echte Niederlage unter KK':
            m['late_rounds'] > 0 and 3*m['late_wall_hits'] >= m['late_rounds'] and m['under_kk_losses'] > 0,
    }


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('baseline', type=Path)
    parser.add_argument('candidate', type=Path)
    parser.add_argument('--enforce', action='store_true', help='Nicht erfüllte Zielwerte: Exit 1')
    args = parser.parse_args()
    base, candidate = (metrics(json.loads(p.read_text())) for p in [args.baseline, args.candidate])
    checks = acceptance(candidate)
    print(json.dumps({'baseline': base, 'candidate': candidate, 'acceptance': checks}, ensure_ascii=False, indent=2))
    if args.enforce and not all(checks.values()):
        raise SystemExit(1)
