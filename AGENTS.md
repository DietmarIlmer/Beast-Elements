# Hinweise für KI-Agenten (Codex, ChatGPT, Claude)

Beast Elements ist ein Handyspiel im Hochformat, das im Browser läuft: statisches HTML, CSS und JavaScript mit three.js r160 (lokal in `lib/`). Kein Build-Schritt, kein Server-Code.

**Zuerst lesen:** `README_FUER_CHATGPT.md` (Aufbau, Starten, was noch fehlt), dann `doku/CODE_KARTE.md` (alle Abschnitte mit Zeilennummern). Für Gestaltung und Spielmechanik gilt ausschließlich [GDD.md](GDD.md). Ältere Konzept- und Übergabetexte dienen nur als Archiv.

**Veröffentlichung:** Jeder Stand auf `main` geht über GitHub Pages sofort live. Änderungen deshalb als Pull Request; nur getestete Stände mergen.

## Regeln

- Kleine, gezielte Änderungen. Keine Umbauten oder Aufräumarbeiten nebenbei.
- Handy zuerst: Hochformat, Touch, 360–430 px breit.
- Spielstand nicht brechen: `localStorage`-Schlüssel `be_meta_v1` bleibt; neue Felder mit Standardwert im Objekt `S` (`js/menues.js`).
- Texte im Spiel auf Deutsch, kurz und einfach.
- `stil.css` bleibt neben `index.html` (das Skript setzt CSS-Variablen mit `url(img/…)`).
- `archiv/` nicht bearbeiten.
- Modelle in `models/` sind riesige Textdateien: nie ganz einlesen; ändern nur mit `werkzeuge/modelle.py`.

## Prüfen vor jedem Pull Request

```bash
node --check js/menues.js
cp js/kampf3d.js /tmp/k.mjs && node --check /tmp/k.mjs
python3 werkzeuge/schnelltest.py   # wenn Playwright da ist: spielt bis zum Boss, meldet Konsolenfehler
```

Ohne Playwright: `python3 -m http.server 8000`, im Handy-Format öffnen, Konsole ohne Fehler, einmal Start → Menü → Kampf → Boss.

## Pull Request

Kurze Beschreibung auf Deutsch: was sich geändert hat und was der Besitzer am Handy ausprobieren soll.
