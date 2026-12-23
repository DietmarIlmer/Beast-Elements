# Beast Elements – Übergabe zum Weiterbauen

**Stand:** Version 136 vom 10. November 2026 (mit Claude gebaut, seit Ende November pausiert).
Dieses Paket ist das komplette, lauffähige Spiel samt Konzept. Getestet am 21. Dezember 2026: Startbildschirm, Menüs, Story-Kampf und Boss laufen ohne Fehler in der Konsole.

**Wo alles liegt:** Im GitHub-Repo `DietmarIlmer/Beast-Elements` ist alles beisammen; jeder Stand auf `main` wird über GitHub Pages veröffentlicht. Als Zip gibt es zwei Teile, die man in denselben Ordner `BeastElements/` entpackt: Teil 1 (Code & Doku, ohne `models/` und `snd/`) und Teil 2 (Modelle & Musik).

---

## 1. Was ist Beast Elements?

Ein Handyspiel im Hochformat, das im Browser läuft (HTML, CSS, JavaScript, three.js r160). Kein Build-Schritt, keine Server-Logik: alles statisch.

- **Kampf in 3D:** Tierische Helden mit einem Element (Blitz, Feuer, Wasser, Erde, Eis, Wind, Licht, Schatten) kämpfen mit einem Stab gegen Gegnerwellen. Jede Welt hat 10 Level; Level 5 und 10 sind Boss-Level. Ein Level hat eine Bauphase (Türme, Minen, Lager, Wall, Kaserne, Totem) und eine Kampfphase. Beim Levelaufstieg im Kampf wählt man eine von 3 Fähigkeiten (mit Kombos). Es gibt Auto-Kampf und Auto-Bau.
- **8 Welten:** Donner-Dschungel (Blitz), Glutvulkan (Feuer), Nebellagune (Wasser), Felsschlucht (Erde), Frostgipfel (Eis), Sturmsteppe (Wind), Sonnentempel (Licht), Schattensumpf (Schatten).
- **8 Bosse mit eigenen Angriffen** (`BOSS_KIT`), einer pro Welt: Donnerkong, Magma-Salamander, Seeschlangen-König, Felsgolem, Frost-Mammut, Sandwurm, Sonnen-Phönix, Schattenhydra. Angriffe werden vorher als Warnfläche am Boden angezeigt (Kreis, Kegel, Rechteck, Ring); bei 2/3 und 1/3 Leben wechselt der Boss die Phase.
- **Meta-Spiel in Menüs:** 24 Helden (Sterne, Level), 25 Begleiter, Ausrüstung mit Juwelen und Schmiede, Ziehungen, Gilde mit Gildenboss, Arena, Dorf, Weltboss, Untergrund mit Mine, Turm und Dungeons, Missionen, Events, Pässe, Shop, Daily, Glücksrad, 15 Reittiere, Skins, Flügel.
- **Das ganze Konzept** steht in [`doku/Spielkonzept.md`](doku/Spielkonzept.md) (auch als `.docx`). Die Abschnitte „Nachtrag …“ am Ende sind der neueste Stand.
- **So sieht es aus:** [`doku/screenshots/`](doku/screenshots/) (Start, Menü, Kampf, Boss).

## 2. Starten

Das Spiel braucht einen kleinen Webserver. Per Doppelklick (`file://`) geht es nicht, weil der Browser dann Module und `fetch` blockiert.

```bash
cd BeastElements
python3 -m http.server 8000
# dann im Browser: http://localhost:8000
```

- Im Handy-Format testen (Chrome-Entwicklertools, Gerät etwa 412 × 915). Das Layout ist auf höchstens 520 px Breite ausgelegt.
- **Am Handy spielen:** den Ordner auf einen statischen Host legen (GitHub Pages, Netlify o. ä.). Die größte Datei hat 7,7 MB.
- Internet braucht es nur für die Schriften (Google Fonts: Lilita One, Nunito). Ohne Netz wird die Systemschrift genommen.
- Neue Profile erhalten echte Startwerte über `newPlayer()` in `js/menues.js` (Stufe 1, erster Held). Die Musterwerte im Objekt `S` sind nur über `?testprofil` auf localhost als bewusstes Testprofil erreichbar.
- Spielstand löschen: in der Konsole `BEMETA.resetGame()`.
- **Schnelltest:** `python3 werkzeuge/schnelltest.py` startet einen Server, öffnet das Spiel in Chromium (Playwright), klickt bis in einen Story-Kampf, ruft den Boss und meldet Konsolenfehler. Bilder landen in `schnelltest_bilder/`. Braucht `pip install playwright` und `playwright install chromium`.

## 3. Ordner

| Pfad | Inhalt |
|---|---|
| `index.html` | HTML aller Bildschirme; bindet Stil und Skripte ein |
| `stil.css` | das ganze Aussehen. Liegt absichtlich neben `index.html`: das Skript setzt CSS-Variablen mit `url(img/…)`, die sonst falsch aufgelöst würden |
| `js/modell-lader.js` | lenkt `fetch("models/<name>.glb.txt")` auf das passende Bündel `models/pk_*.txt` um. Muss vor `kampf3d.js` laufen |
| `js/kampf3d.js` | 3D-Kampf, ES-Modul (≈ 280 KB) |
| `js/menues.js` | Menüs und Meta-Spiel, klassisches Skript in einer IIFE mit `"use strict"` (≈ 390 KB) |
| `lib/` | three.js r160 (`three.module.min.js`, `GLTFLoader`, `BufferGeometryUtils`), über eine importmap eingebunden |
| `models/` | 3D-Modelle (Format siehe Abschnitt 5) und `greatsword_anims.json` (Animationen der Helden) |
| `img/` | 303 Bilder (WebP). Vorsilben: `i_` Icons, `h_` Helden, `c_` Begleiter, `e_` Gegner, `g_` Ausrüstung, `ab_` Fähigkeiten, `fx_` Effekte, `b_`/`t_`/`v_` Gebäude, Türme, Dorf, `bn_` Banner, `bg_` Hintergründe, `sc_` Szenen, `x_` Extras (Reittiere `x_m_`/`x_veh`, Kostüme, Flügel, Rahmen) |
| `snd/` | Musik `m_menu.mp3`, `m_battle.mp3`, `m_boss.mp3`. Fehlt eine Datei, erzeugt das Spiel selbst Musik (WebAudio) |
| `doku/` | Spielkonzept, Code-Karte, Screenshots |
| `werkzeuge/` | `modelle.py` (Modelle aus- und einpacken), `schnelltest.py` (Browser-Test) |
| `archiv/index_v136_einzeldatei.html` | dasselbe Spiel als eine einzige Datei (so war es ursprünglich gebaut). Nur zum Vergleich; nicht weiterbearbeiten |

`stil.css`, `js/kampf3d.js` und `js/menues.js` sind unverändert aus der Einzeldatei herausgelöst. Das Verhalten ist gleich (mit Screenshots verglichen).

## 4. Wie der Code zusammenhängt

**Wegweiser:** [`doku/CODE_KARTE.md`](doku/CODE_KARTE.md) listet alle Abschnitte beider Skripte mit Zeilennummern und den wichtigsten Funktionen.

**Ladereihenfolge:** importmap → `modell-lader.js` → `kampf3d.js` (Modul, läuft erst, wenn die Seite fertig geparst ist) → `menues.js` (läuft sofort). Die Menüs stehen also zuerst; der 3D-Teil meldet sich danach über `window.BE3D.ready = true`.

**Menüs → 3D** (`window.BE3D`, in `kampf3d.js` ab Zeile 1977):

- `BE3D.story(o)` startet ein Story-Level, `BE3D.trial(o)` einen Prüfungskampf (Turm, Dungeons), `BE3D.boss(o)` den Weltboss oder Gildenboss.
- Am Ende ruft der 3D-Teil `o.onEnd(ergebnis)` auf (Sieg, Abbruch, Welle, Schaden …).
- Außerdem: `heroView`/`heroViewStop` (drehbarer 3D-Held in den Menüs, auch mit Reittier), `bossAlive()`, `testMode()`, `playing`.

**3D → Menüs** (`window.BEMETA`, `menues.js` Zeile 2135): `S` (Spielstand), `stats`, `render`, `saveGame`, `resetGame`, `show`, `MODALS`, `storyEnd`, `gbEnd`, `gbVictory`, `mq`, `reqKK`, `FT`.

**Spielstand:** Alles über den Spieler steht im Objekt `S` (`menues.js`). Gespeichert wird im `localStorage` unter `be_meta_v1`, alle 4 Sekunden und beim Verlassen der Seite. `loadGame()` übernimmt die gespeicherten Felder der obersten Ebene in `S`. Neue Felder deshalb mit Standardwert in `S` anlegen, dann bleiben alte Spielstände gültig. Achtung: verschachtelte Objekte (z. B. `S.wb`) werden beim Laden als Ganzes ersetzt; neue Unterfelder dort nach `loadGame()` ergänzen. Weitere Schlüssel: `be_prog` (Levelfortschritt im 3D-Teil), `be_welt`, `be_all`, `be_autof`, `be_vorlage`, `be_autobau`, `be_plan`, `be_mute`, `be_mus`.

**Alter 2D-Kampf:** `menues.js` enthält im Abschnitt „KAMPF“ noch einen älteren Kampf auf einem 2D-Canvas (`startBattle`, `startBoss2D`, `BOSS_MOVES`). Er läuft nur noch als Rückfall, wenn der 3D-Teil nicht geladen ist. Gespielt wird in 3D.

**Testhilfen:**

- `?dev=1` aktiviert den aufklappbaren 🔧 Dev-Bereich. Im normalen Story-HUD bleiben nur Spieleraktionen. Auto-Bau, Auto-Kampf und Bauvorlage sind ab der zweiten Welle in Level 1-1 verfügbar, im Dev-Modus auch früher. Den 3D-Entwicklermodus (Look, Animationen, Modelle, Karte, Gegner) erreichst du dann in den Einstellungen. Der getrennte 2D-Rückfallmodus bleibt erhalten.
- Konsole: `window.__g` (`kampf3d.js` Zeile 2064), z. B. `__g.sim(10)` (10 Sekunden im Schnelldurchlauf), `__g.bossNow({chase:1})` (Boss der Welt sofort), `__g.startLevel(welt, level)`, `__g.openMap()`, `__g.MODELS`, `__g.WORLDS`. `window.__hold = true` friert das Bild ein.

## 5. 3D-Modelle

- **Format:** `models/<name>.glb.txt` ist Base64 eines zlib-gepackten GLB (oder ein rohes GLB in Base64). Entpackt wird im Browser mit `DecompressionStream('deflate')` (`glbBuf` in `kampf3d.js`).
- **Einzeln:** Helden (24), Reittiere `mt_*` (13) und der Weihnachts-Skin.
- **Gebündelt** in `models/pk_<gruppe>.txt` (JSON `{name: base64}`): `en0`–`en7` Gegner, `cp0`–`cp2` Begleiter, `st_*` Stäbe, `tw_*` Türme, `bau` Gebäude. Welcher Name in welchem Bündel liegt, steht in `js/modell-lader.js` (Tabelle `PK`).
- **Werkzeug:** `python3 werkzeuge/modelle.py liste`, `… auspacken [ziel]` (alle als `.glb`, z. B. für Blender), `… einpacken datei.glb name` (zurück ins richtige Bündel oder als Einzeldatei).
- Texturen sind auf 1024 px verkleinert (JPEG); ein Modell hat etwa 1–2 MB. Neue Modelle (z. B. aus Tripo3D) genauso klein halten. Reittiere werden erst geladen, wenn man sie ausrüstet.
- Reittiere: `MT_GLB` (welche ein echtes Modell haben), `MT_CFG` (Breite, Drehung), `mountGLB(key)`. Der Held steht automatisch auf der Oberfläche; längliche Modelle zeigen in Blickrichtung.

## 6. Was noch fehlt

Laut Konzept (Nachträge vom 4. und 10. November). Vor dem Bauen kurz im Spiel nachsehen, ob ein Punkt inzwischen schon da ist.

**Geht ohne Server:**

1. **Reittier im Kampf:** Der Held soll im 3D-Kampf auf seinem Reittier stehen. In der Menü-Ansicht (`heroView`) klappt das schon (`mountGLB`, `mountMesh`).
2. **3D-Modelle für Fliegender Teppich (`veh1`) und Raketenbrett (`veh2`):** heute gebaute Platzhalter (`mountMesh`). Bilder: `img/x_veh1.webp`, `img/x_veh2.webp`.
3. **Boss-Stärke am Handy einstellen:** Schaden und Zeiten je Angriff in `BOSS_KIT` sind nur gerechnet, nicht in echten Kämpfen eingespielt.
4. **Helden-Skins (Outfits)** ausbauen, Event-Skins als echte 3D-Modelle.
5. **Sammelbuch-Balance:** Helden, Begleiter und Fähigkeiten haben vier Etappen (25/50/75/100 %). Die alten Diamantbeträge bleiben erhalten, die neue 75-%-Etappe und passende Ziehungstickets kommen hinzu (maximal 600 Diamanten und 11 passende Tickets pro Sammlung). Bereits abgeholte Etappen zahlen nicht erneut aus. Ein Sammelrahmen fürs Profil und der Titel „Sammler“ sind echte kosmetische Freischaltungen. Das Tempo bis zur vollständigen Sammlung muss noch mit Spielern geprüft werden.
6. **Gilden-Hilfe** (Bauzeit im Dorf verkürzen) ist nur angedeutet.
7. **Licht- und Schatten-Helden** erst nach 2–3 Monaten freischalten (noch nicht abgebildet).
8. **Arena (lokale Simulation):** Liga-Abzeichen und einmalige Aufstiegsprämien für Silber bis Legende sind umgesetzt. Siege/Niederlagen werden unabhängig von Animation oder Überspringen berechnet und sofort einschließlich Versuch, Verlauf, EP und Ruhm gespeichert. Echte PvP-Saisons, Mitspieler und Wirtschaftsbalance bleiben offen.
9. **Echte Tests mit Spielern:** Tempo und Wirtschaft sind nur gerechnet.

**Braucht Server und Store** (vor einer Veröffentlichung Pflicht): Konten und Cloud-Speicher, echte Käufe (App Store, Google Play), echte Werbung statt Platzhalter, echte Mitspieler (Gilde, Chat, Arena, Ranglisten sind heute simuliert), Server-Prüfung gegen Schummeln, Push-Nachrichten, App-Pakete (z. B. mit Capacitor), Rechtliches (Wahrscheinlichkeiten, Altersfreigabe, Datenschutz). Der Technik-Vorschlag dazu steht im Konzept unter „Technik & Umsetzungsplan“.

## 7. Arbeitsregeln

- **Handy zuerst:** Hochformat, Touch, Breite etwa 360–430 px. Jede Änderung im Handy-Format ansehen.
- **Statisch bleiben:** keine Build-Werkzeuge nötig machen; three.js bleibt lokal in `lib/`.
- **Kleine Schritte:** nur ändern, was die Aufgabe braucht; keine großen Umbauten nebenbei. Nach jedem Schritt: Spiel starten, Konsole ohne Fehler, einmal Start → Menü → Kampf → Boss.
- **Spielstand nicht brechen:** Schlüssel `be_meta_v1` behalten, neue Felder mit Standardwert in `S`.
- **Texte auf Deutsch**, kurz und einfach.
- **Look beibehalten:** Comic-Stil mit dunklen Konturen und kräftigen Farben; neue Menüs mit den vorhandenen Klassen aus `stil.css` bauen.
- **Große Dateien nicht in den Chat kopieren:** Die Modelle sind riesige Textdateien. Im Code gezielt mit der Code-Karte und `grep -n` arbeiten.
- **Syntax prüfen** ohne Browser: `node --check js/menues.js`; für das Modul `cp js/kampf3d.js /tmp/k.mjs && node --check /tmp/k.mjs`.
- **Lieferung:** die geänderten Dateien (oder ein Zip mit derselben Ordnerstruktur) und eine kurze Liste, was sich geändert hat und was man testen soll.

### Zentrales UI-System (Sprint 2)
- `design-system.css` enthält Material-, Navigations- und Aktions-Tokens. Neue Aktionsbuttons verwenden `data-ui="primary|secondary|neutral|danger"`; vorhandene Layout-Klassen bleiben erhalten.
- `js/game-icons.js`: `GameIcon("tower", 32)` liefert ein lokales Fantasy-Icon, `GameIcons.draw` zeichnet dasselbe Symbol in Canvas. Alle Keys und die optionale Bild-Asset-Zuweisung: [Icon-Registry](doku/ICON_REGISTRY.md). Alte gespeicherte Text-/Symbolwerte bleiben kompatibel; neue UI nutzt die semantischen Icon-Keys.
- `python3 werkzeuge/sprint2.py` prüft Registry, Emoji-Literale, Touch-Controls und Menüwechsel in 360/390/430 px.

### Atmosphärische Unterscreens (Sprint 3)
- `sprint3-screens.css` ergänzt das gemeinsame Design-System nur für Glücksmaschine, 7-Tage-Login, Kerker, Turm, Pässe/Saison/Fonds, Kalender und Beutel. Vorhandene Hub-Illustrationen und 3D-Kampf bleiben unverändert.
- `MODALS.glueck`: eine gespeicherte Gewinnquittung (`S.glReceipt`) entkoppelt die drei Walzenanimationen von der einmaligen Auszahlung; garantiert nach 250 Drehungen die Gewitterwolke, nach 125 das Phönixküken. Kleine Gewinne je Drehung: Hammer, Spitzhacke, 5 Diamanten, 5 Essenz, ein Fragment des aktiven Helden oder 2 Schmiedesteine (gleich häufig). Gewitterwolken-Duplikat: 20 Essenz. Die Gewitterwolke wird als vorhandenes Reittier freigeschaltet (`S.glCloud`) und ihr beschriebener Blitzbonus gilt beim Anlegen.
- `MODALS.kerker`: alte, bereits ausgezahlte Ruhmesmünzen bleiben erhalten. Die erste Migration bucht die bis dahin nach alten Regeln entstandenen Münzen; danach erzeugen Zellen Münzen zeitbasiert automatisch, die per Einsammeln in `S.arena.ruhm` wandern. Ganze Münzen beim Freilassen werden ausgezahlt, Restanteile bleiben im Kerker.
- Kalender nutzt vorhandene lokale Event-Daten, nicht einen neuen Server-Zeitplan. Materialklassen im Inventar sind eine visuelle Ordnung, keine neuen Drop-Raritäten. Passkäufe bleiben reine Testfunktionen; der Tageswechsel setzt ihre Abholmarkierungen zurück.
- `python3 werkzeuge/sprint3.py` prüft 360/390/430 px, Animation und Gewinnpersistenz, Login, Kerker-Migration, echten Turmkampf, Pass-/Fonds-Abholungen, Kalender-Sprünge und Truhen. Keine echten Käufe.

### Belohnungen, Feedback und Homescreen (Sprint 4)
- `js/reward-ui.js` + `sprint4-juice.css`: zentrale, rein darstellende `RewardModal.show({title,items,...})`, mit Seltenheitsrahmen, gestaffelten Karten, scrollbarer Beute, Tastatur-/Touch-Schutzzeit und Währungsanimation. Die Vergabe erfolgt weiterhin ausschließlich in den jeweiligen Spielfunktionen. `rewardSnapshot()` / `rewardDiff()` in `js/menues.js` lesen die tatsächlich verbuchten Werte, inklusive Spieler-/Saison-EP, Freischaltungen und Fragmente. Keine Übersetzung von Toast-Texten als Quelle der Menge.
- Truhen, Tages-/Wochenziele, Sammlung, Login, Offline-/Schnellpatrouille, Donnerschmiede, Glücksmaschine, Post, Pässe, Missions-/Startziele, Gratis-Paket, normale Ziehungen nach ihrer bestehenden Beschwörungssequenz und weitere Abholwege verwenden die neue Quittung. Die Glücksmaschine speichert sie vor der Animation (`S.glReceipt.rewards`); alte Quittungen bleiben lesbar. Kampfabschlussansichten und laufende Mine-Funde behalten ihren speziellen Spielfluss.
- Donnerschmiede: vormals nur angekündigte Meilenstein-Gewinne werden zusätzlich zu 50 Funken wirklich vergeben. Donnerhammer-Splitter werden im Spielstand gespeichert und im Beutel angezeigt; doppelte mythische Hammer-Funde liefern 10 Splitter. Alte Profile werden nicht rückwirkend ausgezahlt. Kein realer Kauf und keine neue Splitter-Verstärkungsmechanik.
- `SoundManager` benutzt den vorhandenen Web-Audio-Mixer (keinen zweiten AudioContext); Haptik und Lautstärke/Mute bleiben als lokale Einstellungen gespeichert. Reduzierte Bewegung wird respektiert.
- `manifest.json`, eigene App-Icons und Apple/Android-Metadaten ermöglichen den installierten Hochformat-/Standalone-Modus. Kein Service Worker, kein Offline-Installationsversprechen und kein geänderter Spielstand-Schlüssel.
- `python3 werkzeuge/sprint4.py`: 360/390/430 px, tatsächliche Buchungen, doppelte Klicks, Persistenz, lange Beutelquittung, Audio-/Vibrationsschalter und Manifest. Browserprüfung ersetzt keine echte Messung von Haptik, Lautsprecher oder installierter App auf einem physischen Handy.
