# Heatline – Code-Übersicht

Statisches Browser-Spiel (Three.js), Deploy über Netlify ohne Build-Schritt (`netlify.toml`: publish = "."). `index.html` enthält nur das HTML-Gerüst; Code und Daten liegen in eigenen Dateien. Alle `js/*.js` sind klassische Skripte in fester Reihenfolge (siehe `<script>`-Tags in `index.html`) und teilen sich den globalen Geltungsbereich. Neue Dateien also an der richtigen Stelle der Reihenfolge einhängen, und Funktionen/Variablen erst nutzen, wenn ihre Datei vorher geladen wurde (oder erst zur Laufzeit aufrufen).

**Token sparen:** nicht `index.html` oder die `js/data/*.js` komplett lesen. Gezielt per `grep -n` suchen und nur die passende Datei öffnen. Die `js/data/*`-Dateien enthalten nur riesige base64-/JSON-Daten und sollten nie gelesen werden.

| Datei | Inhalt |
|---|---|
| `index.html` | HUD, Menüs, Titel (HTML-Gerüst), Script-Reihenfolge |
| `css/style.css` | Alle Styles |
| `js/00-i18n.js` | Mehrsprachigkeit: Sprachwahl (Browsersprache, gespeichert), automatische DOM-Übersetzung, `storyText`, Untertitel-Schalter |
| `js/i18n/<code>.js` | Sprachpaket (`I18N.<code> = {name, speech, ui, words, story}`), z. B. `en.js`. Quelltexte im Code bleiben Deutsch; neue Sprache = neue Datei + `<script>` in `index.html` |
| `js/01-core.js` | Renderer, Szene, Kamera, Hilfsfunktionen (`$`, `lin`, `canvasTex`) |
| `js/02-materials-sky.js` | Foto-Material (`photoMat`), Himmel, Berge, Sonne |
| `js/03-textures.js` | Prozedurale Texturen, Normal-Maps, Umgebungs-HDRI |
| `js/04-geometry-nature.js` | Geometrie-Sammler, Bäume/Laub/Hecken, Lagerhallen |
| `js/05-props.js` | Detail-Objekte: Container, Bäume, Kran, Stapler, Schiff, Straßenmöbel, Dachtechnik |
| `js/06-city.js` | Stadtaufbau: Viertel, Blöcke, Straßen, Brücken, Kreuzungen, Ampeln, Mauer |
| `js/07-vehicle-models.js` | Fahrzeugmodelle (eigenes Coupé, Typen), geparkte Autos, Licht, Asphalt, Wasser |
| `js/08-cars.js` | Spieler-/Gegnerautos, Polizei-Interceptor, Meshy-Modellautos (JSON nachladen), Optik-Tuning, Kollisionsraster, Aufprall geparkter Autos |
| `js/09-ai.js` | KI-Hilfen, Wegenetz |
| `js/10-state-career.js` | Spielzustand, Speicherstand, Karriere/Heatlist, Testmodus (`?test`) |
| `js/11-races-nav.js` | Strecken, Rundkurs, Checkpoint-Tore, Zielführung, Navi, Leuchtsäulen |
| `js/12-story-portraits.js` | Story-Modus, Vektor-Porträts, Straßenfahrer-Gesichter |
| `js/13-race-menu-cutscenes.js` | Renn-Menü, Zwischenszenen und Zwischensequenzen (`CLIPS`), Pause/Heatlist/Garage |
| `js/14-input-audio.js` | Eingabe (Tastatur, Wischen, Neigen), Ton |
| `js/15-render-fx.js` | Anzeige/HUD, Grafikstufe, Partikel, Regen, Polizeilicht, Post-Processing, Tag/Nacht, Schatten |
| `js/16-menus-title.js` | Titelbild- und Pausen-Karussell, Menü-Aktionen, `goPlay` |
| `js/17-gameloop.js` | `frame()` und Start der Schleife |
| `js/data/photos.js` | Eingebettete Foto-Texturen (`PHOTO`), nicht lesen |
| `js/data/cop-data.js` | Polizeiauto-Modell und -Textur (`COP3D`, `COP_TEX`), nicht lesen |
| `js/data/faces.js` | Eingebettete Porträtbilder (`FACE_IMG`), nicht lesen |
| `cars/` | Meshy-Modelle als JSON plus Texturen (`*_c/_m/_n.jpg`) |
| `clips/`, `lib/` | Videoclips, Three.js und Post-Processing-Bibliotheken |

Neue Texte: deutscher Text im Code/HTML, Übersetzung als Eintrag in `js/i18n/*.js` (`ui`, `{0}` = Platzhalter). Story-Zeilen: ID = Szene_Zeile (`ready8_2`), gleich den Clip-Dateinamen. Untertitel zu Clips: ohne Zusatz zeigt das Spiel die Story-Zeile in der gewählten Sprache; optional `clips/<clip>.<sprache>.vtt` für Zeitmarken.

Testen lokal: `python3 -m http.server`, dann `index.html` öffnen (`?test` schaltet alle Autos frei).

Hinweise zu Karriere und Optik: `QUAL_N` (js/12) = Zahl der Quali-Siege vor einem Duell; Rundkurse (`loopRoute`, js/11) liefern `loop: true`, sonst läuft das Rennen mit einer Runde; die Option `clean` (Optik → „Gelbgrüne Flecken unten“) dunkelt gelbgrüne Dekor-Flecken der Meshy-Texturen im Shader ab (`uClean`, js/08).
