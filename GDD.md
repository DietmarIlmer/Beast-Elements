# Beast Elements · Game Design Document

**Geltung ab Freigabe.** Dieses Dokument ist die alleinige gestalterische und spielmechanische Vorgabe. Frühere Konzepte und Übergaben dienen als Archiv. Bei Abweichungen gilt das GDD als Ziel für V1.0. Änderungen an diesen Regeln benötigen vor der Umsetzung eine ausdrücklich genehmigte GDD-Änderung. Jeder Gameplay-PR nennt das betroffene Kapitel und einen prüfbaren Abnahmetest.

## 1. Spielvision & Kern-Antwort („Warum jeden Tag spielen?“)

Beast Elements ist ein **3D-Tower-Defense-Roguelite-RPG im Hochformat**. Ich stelle Türme auf, lenke einen Tierhelden durch die Wellen und wähle Fähigkeiten, die gemeinsam elementare Kettenreaktionen auslösen. Eine gute Kombination soll eine Welle sichtbar wenden.

**Warum morgen wiederkommen?** Weil ich mit derselben Ente heute den Schwarm per Elektro-Kette besiege und morgen den Tank mit Tiefenfrost knacke. Die heutige Beute finanziert den nächsten Versuch. Auf Home sehe ich das nächste Tor, meine letzte Hürde und eine passende Verbesserung.

**Sessionziel 2–5 Minuten.** Eine kurze Nebenaufgabe oder eine komplette Story-Runde mit Belohnung. Jede Runde bietet mindestens eine bewusste Kombowahl. Fähigkeiten, Status und Baugold enden mit der Runde. Helden, Ausrüstung, Baupläne und Forschung bleiben.

## 2. Story & Welt-Bogen (Welt 1–6)

> „Mein Licht wird schwächer. Wer kommt mit mir durchs Tor?“ — Pip

Pip trägt das Licht, das die Tore zwischen den Tierheimaten offen hält. Ein Sturm zerstreut sechs Funken. Der gewählte Startheld schützt das Lager, während Pip die Spur liest. Jeder befreite Wächter gibt einen Funken zurück und verändert das Lager sichtbar. Pro Welt zehn Level. In Level 5 zeigt der Wächter seinen ersten Angriff, in Level 10 kombiniert er ihn mit der Umweltgefahr.

| Welt · Fokus | Konflikt und Spielraum | Wächter und Gegenmittel |
|---|---|---|
| 1 Donner-Dschungel · Blitz | Ein Blitz spaltet den Torbaum. Regen sammelt Gegner an den Wurzeln. | Donnerkong kündigt Faustschläge mit Bodenringen an. Ausweichen und nasse Gruppen verketten. |
| 2 Glutvulkan · Feuer | Der zweite Funke steckt im Lavakanal. Glutkäfer stürmen den Wall. | Magma-Salamander zieht Brandspuren. Wind bündelt die Käfer vor der Engstelle. |
| 3 Nebellagune · Wasser | Die Flut trennt Pip vom Fährsteg. Heiler verstecken sich im Nebel. | Seeschlangen-König schickt Flutwellen. Lücken nutzen und Heiler einfrieren. |
| 4 Felsschlucht · Erde | Unter dem Lager lösen sich Stützen. Gräber umgehen die erste Turmreihe. | Felsgolem öffnet Risse. Lava auf die Austrittspunkte legen. |
| 5 Frostgipfel · Eis | Das Licht gefriert im Pass. Gepanzerte Herden drängen durch die Schneise. | Frost-Mammut markiert seine Anlauflinie. Seitlich weichen und das Frostfenster ausnutzen. |
| 6 Sturmsteppe · Wind | Der letzte Funke kreist im Sturmauge. Pip muss das Tor von innen anzünden. | Sandwurm taucht ab. Staubspur verfolgen und beim Auftauchen Licht mit Schatten verbinden. |

Im Finale teilt Pip sein Licht mit den Gefährten. Das Tor bleibt offen. Licht und Schatten sind vorher über Fähigkeiten verfügbar. Bereits erreichte spätere Welten bleiben bei Migration zugänglich.

## 3. Charakter-Identitäten (Kern-Roster für Launch)

Startwahl aus Schimpanse, Rotem Panda und Ente. Die übrigen neun sind dauerhaft erspielbare Ziele. Erdmännchen, Pinguin und Hase sind Rettungen in Welt 1–3. Mandrill kommt am siebten Login-Tag. Luchs und Otter sind über das Heldenbanner und feste Turm-Meilensteine erhältlich. Gorilla, Löwe und Krokodil sind Wahlbelohnungen der Weltfinale 4–6, jeweils aus den noch fehlenden dreien. Jede Heldenkarte zeigt Element, Signatur und konkreten Fundort. Bestehende Speicher-IDs bleiben trotz abweichender Modellnamen stabil.

| Held | Wesen · Element | Spielstil und Signatur | Voiceline |
|---|---|---|---|
| Schimpanse | vorwitzig · Blitz | Springt zwischen Gruppen, **Blitzwurf** startet Ketten. | „Wer fängt den ersten Funken?“ |
| Roter Panda | hitzköpfig · Feuer | Bleibt nah am Wall, **Feuerpfote** entzündet den Fronttrupp. | „Pfoten weg von meinem Lager!“ |
| Ente | fürsorglich · Wasser | Bestreicht ganze Reihen mit **Wasserstrahl** und bereitet Kombos vor. | „Alle unter meine Flügel!“ |
| Erdmännchen | wachsam · Erde | Sichert Durchbrüche mit **Erdbeben** am Engpass. | „Ich spüre sie unter uns.“ |
| Pinguin | gelassen · Eis | Bremst dichte Gruppen mit **Blizzard** vor den Türmen. | „Immer schön der Reihe nach.“ |
| Hase | rastlos · Wind | Umkreist Flanken und zieht Nachzügler per **Wirbelsturm** zusammen. | „Wetten, ich bin zuerst am Tor?“ |
| Mandrill | berechnend · Blitz | Unterbricht einzelne Zauberer mit **Donnerfaust**. | „Jetzt zählt der richtige Augenblick.“ |
| Gorilla | beschützend · Blitz | Hält die Front und trifft breite Wellen mit **Weltgewitter**. | „Hinter mir seid ihr sicher.“ |
| Luchs | geduldig · Feuer | Überspringt Tanks und jagt Fernkämpfer per **Flammensprung**. | „Den da hinten übernehme ich.“ |
| Löwe | stolz · Feuer | Hält mit **Sonnenfeuer** ein Gebiet dauerhaft unter Druck. | „Hier endet euer Vormarsch.“ |
| Otter | erfinderisch · Wasser | Schirmt Engstellen per **Dammbau** ab und lenkt Gegner um. | „Ein Ast fehlt mir noch!“ |
| Krokodil | stoisch · Wasser | Bindet schwere Einzelziele mit **Kieferschnapp**. | „Ich lasse erst los, wenn Pip durch ist.“ |

## 4. Die 8 Elemente & verbindliche Kettenreaktions-Matrix

**Trefferregel.** Ein elementarer Standardangriff, eine Fähigkeit oder ein Elementturm setzt pro getroffenem Gegner eine Marke für 5 s. Erneute Treffer desselben Elements erneuern sie. Direktschaden entspricht 100 % des jeweiligen Angriffswerts nach Skill- oder Turmfaktor. Die Marke verursacht allein 0 Zusatzschaden. Kontrolle und Brand des auslösenden Angriffs laufen separat.

| Element | Primärwirkung · Marke | Turmeinsatz | Lesesignal |
|---|---|---|---|
| Wasser | Benetzen · Nass | vor Blitz oder Eis | blaue Tropfen |
| Blitz | Impuls · Elektrisiert | hinter Wasser | gelber Zacken, blauer Lichtbogen |
| Feuer | Entzünden · Brennend | vor Wind oder hinter Erde | rote Flamme, Glutspur |
| Wind | Verschieben · Wind | in Feuerreichweite | mintgrüne Spirale |
| Eis | Verlangsamen · Gefroren | hinter Wasser | cyanfarbene Flocke, Vollkristall nur bei Tiefenfrost |
| Erde | Erschüttern · Erde | vor Feuer am Wall | bernsteinfarbene Gesteinsfacetten |
| Licht | Aufhellen · Licht | neben Schatten | goldene Sonne |
| Schatten | Verdunkeln · Schatten | neben Licht | violette Sichel |

**Alle 28 unterschiedlichen Paare** sind durch folgende fünf Ausnahmen und die Standardregel abgedeckt. Reihenfolge egal. Bei mehreren passenden Marken zählt die älteste. Beide Partner werden verbraucht. Die übrigen 23 Paare behalten ihre Marken ohne Reaktion. Gleiche Elemente stapeln sich nicht. Sekundärtreffer lösen keine weitere Reaktion aus.

**Werte in Basisschaden vor Kampfskalierung**, Radien in 3D-Welteinheiten. Forschungsbonus einmal auf den direkten Reaktionsschaden anwenden. Flächentakte beginnen sofort und enden vor Ablauf der Dauer.

| Paar → Reaktion | Schaden und Dauer | Platzierung · Effekt |
|---|---|---|
| Wasser + Blitz → Elektro-Kette | Sofort 15 am Ursprung, dann 22 je weiterem Ziel. Max. 4 Sprünge à 5 Reichweite, jedes Ziel einmal. | Wasserturm am Eingang, Blitz dahinter. Blauweiße Bögen folgen den Sprüngen. |
| Feuer + Wind → Feuersturm | 3 s, Radius 3,5. Alle 0,5 s 8 Schaden plus Brand. Zieht Gegner zur wandernden Mitte. | Wind ins Feuerfeld richten. Aufsteigender oranger Wirbel. |
| Wasser + Eis → Tiefenfrost | 0 Sofortschaden. Radius 3,8. Für 2 s bewegungs- und handlungsunfähig, Folgeschaden × 1,25. | Vor der stärksten Turmgruppe auslösen. Eiskristalle brechen bei Ablauf. |
| Erde + Feuer → Lavafeld | 4 s, Radius 2,6. Alle 0,5 s 6 Schaden plus Brand. | Auf den Laufweg legen. Rotgoldene Bodenrisse mit sichtbarem Rand. |
| Licht + Schatten → Finsternis-Explosion | Sofort 68 je Ziel in Radius 4,6. Einmal 8 % der maximalen Helden-HP heilen, höchstens bis voll. | Turmradien überlappen lassen. Violette Druckwelle mit Goldsaum. |

Brand beider Felder verursacht 6 Schaden/s für 1,3 s ab letztem Kontakt und wird erneuert. Jede Reaktion zeigt kurz ihren Namen, einen eigenen Effekt und bei aktivierter Rückmeldung Ton und Haptik. Gegner-HP und Angriffswarnungen bleiben sichtbar. Die Auswahl markiert passende Karten, der Sieg zählt Auslösungen statt Treffer.

## 5. Kampf- & Bauphasen-Design

**Story-Zeitbudget für drei Wellen.** 20–35 s Aufbau, dreimal 45–65 s Kampf, zweimal 10–20 s Umbau, 10–20 s Abschluss. Ziel 3–5 Minuten. Die Uhr beschreibt typisches Spieltempo. Manuelles Planen hat kein Zeitlimit.

- **Bauen.** Start mit 50 Baugold plus 5 je Vorratsstufe und der ersten Lagerauszahlung. Freie Plätze pulsieren. Ein dunkles Bodenpanel zeigt Element, Reichweite, Ist- und Folgewert, Preis und Guthaben. Bei Geldmangel bleibt der Kauf gesperrt. Auto-Bau erst nach bewusster Aktivierung.
- **Rollen.** Schussturm fokussiert Einzelziele, Kanone trifft Gruppen. Eis und Wind kontrollieren Engpässe. Lager und Mine finanzieren spätere Wellen. Elementtürme tragen Marken auf. Wall und Kaserne binden Gegner, das Totem verstärkt Held, Türme und Begleiter im Kreis um 10 %.
- **Kämpfen.** Ziehen bewegt, der Grundangriff läuft automatisch. Zwei Daumentasten steuern Fähigkeit und Ultimate. Welle 1 lehrt den Weg, Welle 2 verlangt einen Konter, Welle 3 prüft die Kombination. Beim Stufenaufstieg pausiert der Kampf für eine von drei Karten. Spätestens die zweite Wahl bietet einen erreichbaren Reaktionspartner.
- **Gegner.** Schwärme verlangen Fläche, Tanks Fokusfeuer, Fernkämpfer einen Flankenlauf, Beschwörer frühe Zielpriorität. Elementarschilde zeigen das benötigte Partnerelement. Eine passende Reaktion bricht den Schild sofort, regulärer Schaden kann ihn ebenfalls brechen. Bosse wechseln bei 70 % und 35 % HP das Muster. Schwere Treffer mindestens 0,8 s vorher markieren.
- **Abschluss.** Lager bei 0 HP bedeutet Niederlage. Sind letzte Welle und Gegner beseitigt, hat Sieg Vorrang vor jeder offenen Kartenwahl. Belohnung einmal speichern und anzeigen. Vor dem nächsten Kampf alle Laufwerte löschen und Szene, HUD und Texturen gemeinsam freigeben.

## 6. Schlanker Spielmodi-Katalog & Freischalt-Kurve

| Kernmodus | Ab Welt | Zweck und Grenze |
|---|---|---|
| 1 Story | 1-1 | Lager verteidigen, Tore öffnen, Gefährten retten |
| 2 Turm der Prüfungen | 2-1 | Etagen mit erster Skillwahl, ohne Bauplätze, Wall und Baugold |
| 3 Ressourcen-Dungeons | 2-1 | Kurze Kämpfe für Gold, Schmiedesteine oder Juwelen |
| 4 Weltboss | 2-1 | Persönliche Tagesbestleistung und Schadensmeilensteine |
| 5 Untergrund | 3-1 | Mine mit integrierten Werkzeug-Upgrades und Totem-Hain |
| 6 Helden-Lager | 4-1 | Urzeit-Titan, Händler, sechs Forschungszweige und Aufträge |
| 7 Spezial-Event | 4-1 | Genau ein aktives Hauptevent. Startpakete dürfen daneben stehen. |

**Navigation.** Ab 1-1 Kampf, Held, Fähigkeiten, Ziehungen und 7-Tage-Login. Ab 1-5 Ausrüstung, Turmverwaltung und tägliche Ziele. Ab 3-1 Begleiter. Die fünf Haupttabs bleiben sichtbar. Gesperrte Ziele inklusive Abenteuer und Untergrund zeigen Schloss und Freischaltwelt. Vorhandener Fortschritt wahrt Zugang. Alte Spielstände mit Spielerlevel ab 10 behalten die bereits zugänglichen Systeme.

**Umfang.** Glücksmaschine, Shop, Pässe und Login sind Nebenfunktionen. Zusätzliche Modi erfordern vorherige GDD-Freigabe. Kein Fake-Multiplayer, keine Botlisten, simulierten Chats oder erfundenen Nachrichten. Auch versteckte Einstiege sind gesperrt.

## 7. Spielökonomie & 90-Tage-Fortschritt

Maximal sieben frei disponierbare Kernwährungen. Gebundene Tickets, Pläne, Fragmente, Werkzeuge und Juwelen sind zweckgebundene Gegenstände. Ausdauer begrenzt Versuche. Kein zusätzlicher allgemeiner Shop-Saldo. Wechselnde Events verwenden je einen Fortschrittsbalken ohne weitere Kaufwährung. Altbestände vor jeder Umstellung verlustfrei zuordnen und einmalig quittieren.

| Währung | Quelle | Senke |
|---|---|---|
| Gold | Story, Patrouille, Dungeon | Verstärken, Umschmieden |
| Diamanten | Ziele, Meilensteine, optionale Käufe | Ziehungen, Elementwechsel, Kosmetik |
| Baugold | Rundenstart, Lager, Mine | Gebäude und Ausbau der laufenden Runde |
| Lager-Münzen | Aufträge, Tagesboss | Händler, Forschung |
| Tiefenkristalle | Mine | Totem-Hain |
| Schmiedesteine | Dungeon, Beute, Ziehungsbonus | Verstärken, Umschmieden |
| Essenz | Begleiter-Duplikate, Aufgaben | Begleiterstufen |

**Rechenregeln.** Erst das Endergebnis runden. KK ist ein Richtwert und sperrt keine Kämpfe.

- `KK = rund(95 × Angriff + 6 × HP + 40 × Trainings-DEF + 60 × Trainings-Tempo + 400 × Anzahl eigener Helden + Planwert)`. Angriff und HP enthalten dauerhafte Boni. Trainings-DEF und -Tempo betragen 0,75 und 0,5 je Spielerlevel. Planwert je Plan = 350 × Seltenheitsrang (1–5) × Sterne. Bei Grundgebäuden zählt erst der zweite Stern.
- `L = 10 × (Welt − 1) + Level − 1`. Empfohlene KK = `rund(8000 × (1 + (L / 17,3)^(1 / 0,639))^1,25 × Bossfaktor)`. Faktor 1,06 bei Level 5 und 10, sonst 1.
- Story-Sieg = `1800 + 150 × Level + 1500 bei Boss` Gold. Patrouille = `rund(38 × anrechenbare Minuten × (1 + 0,15 × (Welt − 1)) × (1 + 0,02 × Goldsuche))`.
- Verstärken ab Stufe N kostet `400 + 120 × N` Gold und `1 + abrunden(N / 5)` Steine. Forschung kostet `100 + 60 × N` Lager-Münzen, maximal doppelte Lagerstufe. Pro Stufe +1 % Angriff oder Leben, +2 % Turmschaden, +3 % Reaktionsschaden, +5 Baugold oder +2 % Patrouillengold.

**Abnahmeziele für kostenlose Konten** bei drei kurzen Sessions täglich, ohne Werbung oder Käufe. Das sind Testkorridore für V1.0, keine gemessenen Spielerwerte.

| Zeitpunkt | KK | Erreichbares Ziel |
|---|---|---|
| Tag 1 | 9.000–12.000 | 1-5, erste Reaktion und Verbesserung |
| Woche 1 | 13.000–22.000 | 2-1, Turm und Mandrill |
| Tag 30 | 37.000–55.000 | 4-1, erste Forschung und zwei tragfähige Kombinationen |
| Tag 90 | 110.000–130.000 | 6-10, Finale mit frei erspielbarem Team |

Wenn der Median kostenloser Testkonten zwei Tage am selben Pflichtkampf festhängt, zuerst Gegner, Ressourcen und Lehrhinweise prüfen. Keine Kaufaufforderung als Lösung.

## 8. Faires Monetarisierungskonzept

Alle sechs Welten, zwölf Kernhelden und fünf Reaktionen sind ohne Zahlung und ohne Video erreichbar. Neue Skins verändern nur das Aussehen. Bestehende Kaufboni vor Launch in frei erspielbare, gleichwertige Fortschrittsboni überführen. Kein Verlust erworbener Werte.

| Maximal drei Banner | Verbindliche Garantie für V1.0 |
|---|---|
| Helden & Begleiter | Je getrennt wählbarem Pool spätestens beim 100. Zug episch oder besser. |
| Fähigkeiten | Mindestens selten, spätestens beim 10. Zug episch oder besser. |
| Ausrüstung & Baupläne | Spätestens beim 100. Waffenzug episch oder besser, beim 50. Planzug legendär oder besser. |

Vor Bestätigung stehen Kosten, Chancen, Duplikatregel und Restzüge am Banner. Ein Zehnerzug zählt als zehn aufeinanderfolgende Einzelzüge. Nur ein Treffer der garantierten Stufe oder höher setzt den jeweiligen Zähler zurück. Wechsel, Updates und Pausen erhalten alle Zähler. Eine gleichwertige oder schwächere Waffe liefert einen Bauplan oder sechs Fragmente plus drei Bonussteine. Beim garantierten Treffer muss auch der Ersatz mindestens die garantierte Qualität haben. Keine reine Materialniete.

**Angebote.** Werbefrei gewährt die Video-Boni ohne Abspielen. Der Monatspass bietet Komfort wie längere Offline-Speicherung und Sammelabholung. Videos starten nur nach aktiver Wahl mit sichtbarem Ertrag. Abbruch kostet nichts. Keine Zwangswerbung, künstlichen Countdown-Angebote oder exklusiven Kampfwerte.

## 9. Visuelle & UX-Standards + Umsetzungs-Roadmap (V1.0 Launch-Checkliste)

- **Farben.** Hintergrund `#0F2420` bis `#16332D`, Karten `#17322C` oder `#1D3C35`, 1–2 px Bronze mit 35 % Deckkraft. Titel `#F7F2E4`, Nebeninfos `#B8CFC5`, Werte `#FFD466`. Goldbuttons mit `#2A1805`, Smaragdbuttons mit weißer Schrift. Normaltext mindestens 4,5:1 Kontrast.
- **Bildsprache.** 0 % System-Emojis, 100 % freigestellte 3D-Icons über GameIcon oder registrierte Spielgrafiken. Licht von links oben, klare Silhouette bei 28 px. Status immer durch Form und Farbe unterscheiden.
- **Einhandbedienung.** Hauptaktionen im unteren Daumenbereich, Touchflächen mindestens 44 × 44 px. Sichere Ränder, lesbare Namen, erste Karte unter dem Header. Cooldowns mit Ring und Zahlen. Bewegung, Ton und Haptik abschaltbar.
- **Belohnungen.** Ein zentrales RewardModal zeigt alle gutgeschriebenen Gegenstände, Währungen und EP mit korrekten Mengen. Sammelaktionen ergeben eine Quittung. Wiederöffnen darf nichts doppelt auszahlen.

| Priorität | Phase | Freigabekriterium |
|---|---|---|
| 1 | Kernkampf | [ ] Alle fünf Reaktionen in beiden Reihenfolgen, Statusablauf, Story → Turm → Story und gleichzeitiger Sieg/Stufenaufstieg automatisiert geprüft. |
| 2 | Inhalt und Balance | [ ] Sechs Weltfinale, zwölf Fundorte, sieben Modi, Gratis-Fortschritt und alle Garantien inklusive Duplikaten nachgewiesen. |
| 3 | Geräte und Spielstände | [ ] Neu- und Altprofile verlustfrei. Playwright bei 360, 390 und 430 px Breite plus echte Android- und iOS-Geräte. Keine abgeschnittenen Texte, fehlenden Assets oder Konsolenfehler. Warmer Kampfstart unter 2 s auf den Referenzgeräten. |
| 4 | Veröffentlichung | [ ] Signierte Builds, Kaufwiederherstellung, Video-Abbruch, Datenschutzangaben, Altersfreigabe und Store-Material geprüft. Geschlossene Tests über TestFlight und Google Play, danach gestaffelter Rollout mit Rückfallplan. |

Eine Phase endet erst mit dokumentierter Abnahme. Blockierende Abstürze, verlorene Spielstände oder falsche Abbuchungen stoppen die Veröffentlichung.
