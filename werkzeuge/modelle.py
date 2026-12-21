#!/usr/bin/env python3
"""Beast Elements – 3D-Modelle aus- und einpacken.

Das Spiel lädt jedes Modell als Text: Base64 eines zlib-gepackten GLB (Datei models/<name>.glb.txt).
Helden, Reittiere (mt_*) und Skins liegen so einzeln. Gegner, Begleiter, Stäbe, Türme und Gebäude liegen
gebündelt in models/pk_<gruppe>.txt (JSON: {"<name>": "<base64>", ...}); welche Gruppe zu welchem Namen
gehört, steht in js/modell-lader.js (Tabelle PK).

Aufrufe (im Ordner BeastElements):
  python3 werkzeuge/modelle.py liste                    alle Modelle mit Größe und Quelle
  python3 werkzeuge/modelle.py auspacken [ziel]         alle Modelle als .glb nach ziel/ (Standard: modelle_glb/)
  python3 werkzeuge/modelle.py einpacken datei.glb name neues oder geändertes Modell zurück ins Spiel

Beim Einpacken landet das Modell automatisch im richtigen Bündel, wenn der Name in PK steht,
sonst als models/<name>.glb.txt. Neue Modelle: Texturen höchstens 1024 px, Datei möglichst unter ~1,5 MB.
"""
import base64, json, os, re, sys, zlib

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MODELS = os.path.join(ROOT, 'models')


def pk_map():
    src = open(os.path.join(ROOT, 'js', 'modell-lader.js'), encoding='utf-8').read()
    m = re.search(r'const PK=(\{[^{}]*\})', src)
    return json.loads(m.group(1)) if m else {}


def decode(txt):
    raw = base64.b64decode(txt.strip())
    return raw if raw[:4] == b'glTF' else zlib.decompress(raw)


def encode(glb):
    return base64.b64encode(zlib.compress(glb, 9)).decode('ascii')


def alle():
    """liefert (name, quelle, base64-text) für jedes Modell"""
    for f in sorted(os.listdir(MODELS)):
        p = os.path.join(MODELS, f)
        if f.endswith('.glb.txt'):
            yield f[:-8], f, open(p, encoding='ascii').read()
        elif f.startswith('pk_') and f.endswith('.txt'):
            for name, txt in json.load(open(p, encoding='utf-8')).items():
                yield name, f, txt


def cmd_liste():
    n = 0
    for name, quelle, txt in alle():
        print(f'{name:28s} {len(decode(txt)) / 1e6:6.2f} MB  in {quelle}')
        n += 1
    print(n, 'Modelle')


def cmd_auspacken(ziel='modelle_glb'):
    ziel = os.path.abspath(ziel)
    os.makedirs(ziel, exist_ok=True)
    n = 0
    for name, quelle, txt in alle():
        unter = os.path.join(ziel, quelle[:-4]) if quelle.startswith('pk_') else ziel
        os.makedirs(unter, exist_ok=True)
        open(os.path.join(unter, name + '.glb'), 'wb').write(decode(txt))
        n += 1
    print(n, 'Modelle nach', ziel)


def cmd_einpacken(datei, name):
    glb = open(datei, 'rb').read()
    if glb[:4] != b'glTF':
        sys.exit('Das ist keine GLB-Datei (binäres glTF).')
    txt = encode(glb)
    gruppe = pk_map().get(name)
    if gruppe:
        p = os.path.join(MODELS, f'pk_{gruppe}.txt')
        d = json.load(open(p, encoding='utf-8'))
        d[name] = txt
        open(p, 'w', encoding='utf-8').write(json.dumps(d, separators=(',', ':')))
        print(f'{name} -> {os.path.relpath(p, ROOT)} ({len(txt) / 1e6:.2f} MB Text)')
    else:
        p = os.path.join(MODELS, name + '.glb.txt')
        open(p, 'w', encoding='ascii').write(txt)
        print(f'{name} -> {os.path.relpath(p, ROOT)} ({len(txt) / 1e6:.2f} MB Text)')


if __name__ == '__main__':
    a = sys.argv[1:]
    if a[:1] == ['liste']:
        cmd_liste()
    elif a[:1] == ['auspacken']:
        cmd_auspacken(*a[1:2])
    elif a[:1] == ['einpacken'] and len(a) == 3:
        cmd_einpacken(a[1], a[2])
    else:
        print(__doc__)
