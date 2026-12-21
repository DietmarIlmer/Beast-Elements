# Code-Karte Beast Elements (v136)

Zeilennummern gelten für die Dateien in diesem Paket. Pro Abschnitt: wichtigste Funktionen und Konstanten (Großbuchstaben = Datentabellen).
Suchen geht am schnellsten mit `grep -n "function name" js/*.js`.

## js/kampf3d.js

3D-Kampf (ES-Modul, three.js r160): Szene, Held, Stäbe, Gegner, Bosse, Fähigkeiten, Gebäude/Türme, Reittiere, Begleiter, Spielschleife

- **Z. 7 – Renderer, Szene, Kamera**: resize, LOOK_O
- **Z. 29 – Dschungel-Boden**: FIELD_W, XLIM, ARN, SPAWN_Z, arClamp, outPos, PORTAL, BP_POS, SUP_POS, WALL_Z, MINE_POS, buildGround
- **Z. 141 – Held laden**: NAMES, LABEL, MODELS, glbBuf, loadPack, buildPack, GS_MAP, buildGrip, applyMode
- **Z. 211 – Stäbe**: ELEMS, RFX, RARS, STAFFS, buildStaffs, SCFG, loadStaff, attachStaff, bone, liftArm, rotWorld, palm, sharpMap, groundUpdate, tailUpdate, staffUpdate
- **Z. 301 – Element-Effekte am Kristall**: mkTex, TEX, EFX, RLV, clearFx, staffFx, usePack, play
- **Z. 402 – Steuerung**
- **Z. 413 – Gegner**
- **Z. 416 – Boss-Mechaniken**: TMAT, fieldFix, bossSpot, pushHero, bossSay, bossHeal, bossAdds, bHold
- **Z. 432 – Warnflächen**: teleGeo, tele, teleLen, teleFill, teleIn, teleEnd, telesUpdate
- **Z. 452 – bleibende Gefahren**: hazard, hazEnd, hazardsUpdate, bossClear, pool, breath, rockFall
- **Z. 468 – Auto-Kampf: Gefahr erkennen und ausweichen**: dangerAt, dodgeDir
- **Z. 479 – Boss-Hilfen**: chargeLen, nova, whirl, devil, beam
- **Z. 507 – die acht Bosse**: BOSS_KIT, bossAI, markHit
- **Z. 625 – Welten und Gegner**: ROLE, BEATS, WORLDS, WMOD, EN_H, EN_HX, NORIG, skClone, enGltf, loadEn, OBC, FLAPC, FLAP_GLSL, flapMat, PROC_RUN, SLITHER, BODYC, BODY_GLSL, bodyMat, preloadEnemies, enInst, makeBug, makeBug0, makeModelEnemy, applyWorld, wormDust, wormUpdate, underMove, hopF, enProc, enProc2, enAnim, eSwing, throwAt, eshotsUpdate, tryThrow, flyUpdate
- **Z. 857 – Effekte**: zap, ring, spr, emit, partsUpdate, dmgNum, numsUpdate, kick, flashScreen, YEL, hitFx, PROG, STORY, DAY, dayNight, ARX, buildArena, leaveArena, storyPow, storyPowAH, dmgEnemy
- **Z. 928 – Fähigkeiten (Level-Auswahl im Kampf)**: ELC, ELN, STATS, SIG, COMBO, fa2, abMul, gainXP, lvPillar
- **Z. 972 – Auswahl**: offerPool, pick3, offer, autoScore, choose, comboOn, drawSlots, resetAbil
- **Z. 1008 – Hilfen**: inRange, strongest, densest, healHero, epos, shoot, projUpdate, slow, stun, burn, statusUpdate, eSpeed, zone, zonesUpdate, clearZones, clearBlades
- **Z. 1045 – Ausführen**: cast, abilUpdate, FXT, bill, billUpd, abilFx
- **Z. 1107 – Gebäude: Bauphase / Kampfphase, Lager, Minen, Türme, Wall, Kaserne, Totem**: TW_KEYS, QORD, twFix, TW_COST, MINE_COST, LAGER_COST, WALL_COST, SUP_COST, MK_N, TOT_R, KIND, TOWERS, PADC, PADI, padIcon, nearBuild, padAnim, padLooks, prepModel, fetchGlb, loadTw, loadBd, wallModel, mkGate, gateAnim, portalAnim, mkMine, lagerLook, aura, decor, clearDecor, placed, setTower, COSTS, buildAt, upLager, hitWall, totMul, mkMonkey, syncMk, mkNear, hurtMk, mkUpdate, payday, startBau, startKampf, autoBuildAll, autoStep, twTop, twInR, beamOf, beamUpdate, twShoot, towersUpdate, towersFx, resetBuild, bpHit, openBau, closeBau, card, card2, drawBau, drawBV
- **Z. 1457 – Spiel**: CUR, genWaves, WAVES, LVM, WCODE, setWorld, warmEnemies, startGame, nextWave, nearest, handPos, SX, later, timersUpdate, busy, upperShot, upperUpdate, oneShot, palisade, keepIn, heroUpdate, hurtHero, KIT, kitFx, kitLabels, skill1, ult, enemiesUpdate, fireBolt, bolts_fx, win, winFx, lose
- **Z. 1642 – Level, Fortschritt, Weltkarte**: PRG, ALL, lvOpen, levelDone, ovButtons, startLevel, openMap, closeMap, renderMap, weltLbl
- **Z. 1682 – Look umschalten und Animations-Test**: staffLook, setElem, HERO_EL, buildAnimPanel
- **Z. 1703 – Gegner-Test: jeden Gegner einzeln ansehen und sein Verhalten prüfen**: ROLE_N, CLIP_N, quirkOf, labClear, labOpen, labClose, labSpawn, labClips, labPlay, labHold, labCam, labUI, portraitObj, portraitTower, portraitBd, portraitEnemy, portraitShot
- **Z. 1801 – Brücke zu den Menüs (Story-Modus)**: META, setSups, storyHero, storyFinish, trTick, wbTick, wbFinish, snapCam, coverOn, coverOff, CSK, MBASE, cskin, heroViewStop
- **Z. 1849 – Reittiere als kleine 3D-Modelle**: mountMesh, MT_GLB, MT_CFG, mountGLB, HVID, heroView
- **Z. 2003 – Schleife**: loop
- **Z. 2007 – Begleiter im Kampf: fliegen neben dem Helden, Flügelschlag per Shader**: CPM, CPF, CP_GLSL, cpFlapMat, cpLoad, cpMake, CP_SLOT, autoHero, compUpdate, step

## js/menues.js

Menüs/Meta-Spiel (klassisches Skript, IIFE, "use strict"): Daten, Ansichten, Modals, Ziehungen, Gilde, Arena, Dorf, Weltboss, Spielstand, Sound/Musik

- **Z. 11 – Daten**: ELEM, HEROES, SIG3, HERO_BASE, COMPS, CSTN, CFAM, cTxt, COMP_BY, FAEH, QUAL, COMBOS, FA_STD, FA_2, faQEff, faSEff, FA_LV, faRollQ, faLvHtml, DUOS, RAR, SLOTS, BONI, GEMS, trainEq, stats
- **Z. 165 – Zeichnen: Tiere**: HIMG, heroImg, loadHeroImgs, drawHero, drawComp, drawComps, CIMG, compPortrait, compPortrait0, circ, rr, shade, HCX, headCx, portrait, drawBug
- **Z. 256 – UI Helfer**: toast, EMB, modal, MST, popup, closeModal, modalBack, reqKK, ROM, WINFO, WMOD3, EIMG, enImg, ENN, ENR
- **Z. 293 – Baupläne für Türme**: BPQ, BPD, BPBLD, BP_STAR, BP_MYT, bpDaily, bpEnsure, bpGive, bpKK, bpCanStar, bpStar, bpRoll, bpPull, bpChoose, bpLevelDrop, viewTuerme, bpDetail, bpForBattle, addPxp, countTo, INF_KEYS, infPaths, infFill, infToggle, refreshTop, fitTop
- **Z. 366 – Ansichten**: render
- **Z. 377 – Szenen (Untergrund, Gilde): gerenderte Karte mit Gebäuden zum Antippen**: SCSPOTS, SUB, openSub, SCBOX, sceneView, viewUnter, openHall
- **Z. 394 – Gilde lebt: Mitglieder greifen den Gildenboss über den Tag an**: GMEM, GB_HIT, gbEnsure, gbHit, gbSim, gbChat, gbRally, gbAttack, gbEnd, gbVictory, viewGilde
- **Z. 427 – Mine: Texturen und Grab-Effekte**: mineTexCss, thud, digFx, lootFx, offlineMin
- **Z. 465 – Hauptmissionen: endlose Zielkette, immer genau ein nächstes Ziel**: MQK, MQR, mq, mqClaim, mqTag, dailyDot, viewHome, fr, jungleBg, rndS, bush, ZL_KINDS, zlEnsure, zlInfo, zlOdds, ZPITY, zlStep, zlHtml, HSTAR, STC, starHtml, heroGive, heroStar, heroDetail, viewHeld, verst, pickSup
- **Z. 603 – Begleiter: Sterne (Fragmente) + Level (Essenz)**: CDUP, cEnsure, CCOND, cGabeOn, cFamSets, compAgg, cPerle, compB, compGive, compStar, compLv, compRoll, compDetail, pickComp, m, pickMain, viewAusrHub, GKEY, XIMG, CSKN, sockDots, EXTRA, viewRuest, drawDoll, showcase, slotDetail, drawExtras, pickExtra, pickG2, viewBuch, TOT_OPEN, viewStaerke, viewBegl, viewJuwel, PITY, ODDS, ZART, viewZieh, zlChances, QTIER, showReveal, doPull, viewFa, viewUnterOld, kkDelta, kkArrow, forge, openStash
- **Z. 874 – Kampfwerte für den 3D-Kampf**: ELW, addBonus, combatStats, WSYN, synText, openStats, GTECH, viewGildeOld, shopList, DSHOP, viewShop
- **Z. 988 – Modals**: MODALS, dailyGo, ICO, icoOf, feedDrop, dq, rankRows
- **Z. 1346 – Starterwahl**: buildStarter, TUT, coach
- **Z. 1363 – KAMPF**: SPOTS, initB, BLD, UPS0, startBattle, resize, view, toWorld, setPhase, updHud, startWave, spawn, dmgEnemy, nearest, totemBoost, bolt, heroAttack, castOne, castUlt, openBMenu, closeBMenu, autoBuild, faMult, comboMult, faOptions, showFaChoice, autoPickUp, applyUp, faUpdate, loop, update, draw, AREA, AREA_EN, TRAIT_TXT, BOSSES, BOSS_MOVES, hurtH, bossMech, areaEl, deco, jungleBgWorld, jungleBgWorldOld, drawBld
- **Z. 1653 – PAY-EVENT**: EV_MS, EV_PITY, EV_SHOP, EV_POOL, pickWahl, PE_PITY, PE_SHOP, PE_POOL, openPay, renderPay, openEvent, renderEvent
- **Z. 1717 – ARENA**: LEAGUES, BEATS, genOpps, openArena, renderArena, arenaFight, fr
- **Z. 1771 – GILDENFESTUNG**: FORT, openFort, renderFort
- **Z. 1794 – DORF**: vReady, openVillage, renderVillage, villPlot
- **Z. 1831 – WELTBOSS**: WB_ELS, WB_NAMES, startBoss, wbEnd, startBoss2D, coinType, COIN, updateBoss, drawBossLayer, endBoss, endBattle
- **Z. 1919 – Spielstand**: SAVE_KEY, saveGame, loadGame, resetGame
- **Z. 1928 – Story im 3D-Kampf**: faDetail, faPower
- **Z. 1942 – Prüfungskämpfe in 3D (Turm, Dungeons)**: faForBattle, startTrial, trialWaves, startStory, winDeco, showResult, storyEnd, adWinLeft, powerUpBox
- **Z. 1987 – Klick-Gefühl: Ring, Funken, kurzer Ton, leichtes Vibrieren**: tone, noise, fx
- **Z. 2036 – Musik: wird beim Spielen erzeugt; liegt eine Datei snd/m_<modus>.mp3 bereit, spielt stattdessen sie**: phrase, newPh, stepPlay, tick, fadeEl, mode, blip, burst, infoize, infoView, AVK, avatarize, EMO, EMORE, RINK, rarInk, emoIcons, STA_MS, staTick

## js/modell-lader.js

fetch-Weiche: models/<name>.glb.txt wird aus dem passenden Bündel models/pk_*.txt geholt


