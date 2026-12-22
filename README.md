# 🎄 Weihnachtsdorf Geschenkesuche

Interaktives 3D-Weihnachtsspiel (Three.js / React Three Fiber) für Mama und Papa.
Ein verschneites Miniaturdorf dreht sich wie ein Plattenteller – in 18 identischen roten Geschenken
sind 17 Erinnerungen (Fotos/Videos) und **ein** echtes Geschenk (Gutschein) versteckt.

Die komplette App ist statisch und läuft auf GitHub Pages. Alle Texte sind auf Deutsch.

## Entwickeln

```bash
npm install
npm run dev       # lokaler Dev-Server
npm run build     # Produktions-Build nach ./dist (relative Pfade, base: './')
npm run preview   # Build lokal ansehen
```

Die Seite läuft auf GitHub Pages: **https://berndkarlsb.github.io/frohe-weihnachten-2026/**  
Der Quellcode liegt im Branch `main`, der veröffentlichte Produktions-Build im Branch `gh-pages`.

## Eigene Fotos, Videos und Gutscheine einsetzen

Alles Austauschbare liegt in **`public/media/`** – es muss kein Code angefasst werden. Nach dem Austauschen
baust du mit `npm run build` und veröffentlichst den Inhalt von `dist` im Branch `gh-pages`.

```
public/media/
├── config.json              <- Liste aller Erinnerungen + Gutscheine
├── memories/                <- deine Fotos (.jpg/.png/.webp/.svg) und Videos (.mp4/.webm/.mov)
└── final/
    ├── mama.jpeg                 <- Mamas Gutschein (Hochformat, 1752×2336)
    └── papa.jpeg                 <- Papas Gutschein (Hochformat, 1752×2336)
```

### Schritt für Schritt

1. **Erinnerungen** in `public/media/memories/` legen. Hoch-, Quer- und Quadratformat sind egal –
   die Medien werden bildschirmfüllend im jeweils passenden Seitenverhältnis dargestellt, nichts wird beschnitten
   oder verzerrt. Videos bitte komprimieren (ca. 5–15 MB, `.mp4` mit H.264 läuft überall, auch auf dem iPhone).
2. **Gutscheine** nach `public/media/final/` legen und in der `config.json` eintragen. Jedes Seitenverhältnis
   funktioniert; Mama und Papa sind aktuell als Hochformat-JPEGs (`1752×2336`) hinterlegt.
3. **`public/media/config.json`** anpassen:

```json
{
  "finalGifts": {
    "mama": {
      "image": "./media/final/mama.jpeg",
      "downloadFilename": "Weihnachtsgeschenk_Mama.jpg",
      "title": "Frohe Weihnachten, Mama! 🎄"
    },
    "papa": {
      "image": "./media/final/papa.jpeg",
      "downloadFilename": "Weihnachtsgeschenk_Papa.jpg",
      "title": "Frohe Weihnachten, Papa! 🎄"
    }
  },
  "memories": [
    { "type": "image", "src": "./media/memories/01_IMG-20251228-WA0005.jpg", "caption": "Optionaler Text" },
    { "type": "video", "src": "./media/memories/05_VID-20260424-WA0021.mp4" }
  ]
}
```

   * `type` ist `"image"` oder `"video"`.
   * `src` ist immer relativ und beginnt mit `./media/…`.
   * `caption` ist optional (leer lassen oder weglassen = kein Text).
   * Die Reihenfolge in `memories` ist die Reihenfolge, in der die falschen Geschenke geöffnet werden.
4. **Anzahl der Geschenke:** Es werden automatisch `memories.length + 1` Geschenke im Dorf versteckt.
   Aktuell sind 17 Erinnerungen und damit **18 Geschenke** eingetragen (Maximum: 17 Erinnerungen + 1 Gutschein).
5. `git add . && git commit -m "Echte Geschenke" && git push` – nach ca. 1 Minute ist der Link aktualisiert.

> Tipp: Öffne die Seite am Handy im Hochformat und spiele einmal komplett mit „Für Mama“ **und** „Für Papa“ durch.

### Platzhalter neu erzeugen

`npm run media` erzeugt die früheren Platzhalter neu und überschreibt dabei `public/media/config.json`.
Für die echten Medien ist das nicht nötig.

## Spielablauf

1. **Startbildschirm:** „Für Mama“ oder „Für Papa“ wählen. Danach stellt die Einführung die drei Gesten einzeln
   mit einem wandernden Leuchtpunkt vor und bewegt das Dorf dabei passend mit: zuerst **Drehen** (Punkt
   waagerecht, Dorf dreht mit), dann **Zoomen** (zwei Punkte wandern senkrecht auseinander, Kamera zoomt hinein)
   und zuletzt **Kippen** (ein Punkt wandert senkrecht, die Kamera neigt sich). Die komplette Einführung dauert
   gut 8 Sekunden und stellt danach die Ausgangsansicht wieder her.
2. **Suchen:** Dorf waagerecht mit dem Finger drehen, senkrecht ziehen zum Kippen (bis unter die Dächer),
   mit zwei Fingern (bzw. Mausrad) zoomen, Geschenke antippen.
   Oben rechts speichert **„Bildschirmfoto“** die aktuelle Dorfansicht als PNG – mit genau dem Zoom, Kipp- und
   Drehwinkel sowie den Charakterpositionen des Augenblicks. Der Button selbst ist nicht Teil des Bildes.
   Oben links lädt **„Familienfoto“** ein fest hinterlegtes Gruppenfoto (`public/media/familienfoto.png`)
   herunter: alle 13 Charaktere auf der vorderen Brückenhälfte. Die vier Männer stehen als Paare direkt hinter
   ihren Partnerinnen; die drei Frauen tragen jetzt klar unterscheidbare Mäntel in Senfgelb, Altrosa und Petrol.
   Davor reihen sich die fünf Kinder auf, im Vordergrund schaut der Rentierhund mit leuchtender Nase zur Seite,
   und die Spielzeugeisenbahn fährt unten durchs Bild. Aufgenommen mit der maximalen Nähe (`zoom = 0.3`),
   der niedrigsten Kameraneigung und einer Dorfdrehung von `1.85`.
   Das Dorf lässt sich nicht verschieben – der Drehpunkt bleibt in der Mitte. Der maximale Zoom kommt jetzt
   näher heran als zuvor. Sind nach 8 Sekunden keine unentdeckten Geschenke sichtbar, erscheint der Hinweis
   „↔ Dorf drehen“.
   Nach dem Antippen eines Geschenks zoomt die Kamera zuerst auf die Gesamtansicht zurück, bevor die Box
   zum Öffnen nach vorn fliegt. Nach „Weiter suchen“ kehrt sie wieder zum gespeicherten Zoom, Kippwinkel
   und Drehwinkel zurück, aus dem das Geschenk geöffnet wurde.
3. **Falsche Geschenke (1–17):** Foto/Video bildschirmfüllend im passenden Seitenverhältnis. Wo das Medium den
   Bildschirm nicht ausfüllt, bleibt das Dorf sichtbar; die Glas-Bedienleiste in der Optik der Startseite liegt
   darüber („Ups, falsches Geschenk aufgemacht. Aber dafür eine schöne Erinnerung von diesem Jahr gefunden.“ →
   „Weiter suchen“). Fotos lassen sich per Zwei-Finger-Geste oder Mausrad vergrößern und verschieben;
   Doppeltippen wechselt zwischen Normalansicht und Vergrößerung. Videos laufen einmal bis zum Ende und bleiben dann mit einem
   „Nochmal abspielen“-Button stehen, statt in einer Schleife weiterzulaufen. Alle Texte verwenden die
   eingebettete Weihnachtsschrift „Dancing Script“.
4. **Das letzte Geschenk:** Der persönliche Gutschein mit Feuerwerk, „Gutschein speichern“ und „Nochmal von vorne“.

Welches der 18 Geschenke das „echte“ ist, wird nicht vorab festgelegt: Das zuletzt geöffnete Geschenk ist immer das echte.

## Charaktere im Dorf

Die früheren Figuren und Standee-Vorlagen wurden gelöscht. `src/scene/HumanKit.tsx` ist jetzt der einzige
Charakteraufbau: ein modularer React-Three-Fiber-Baukasten mit `HumanBody`, `HumanArms`, `HumanHead`,
`Beard`, `Glasses`, `BeanieFlat`, `BeaniePom`, `KidsHair`, `WomenHair`, `Scarf` und 13 Presets
`char01`–`char13` (`CHARACTER_SHEET_HUMANS`, `HumanCharacter`, `HumanCastShowcase`). Die Figuren sind
geschlossene 3D-Meshes, stehen mit dem Fußpunkt auf y = 0 und blicken nach +Z.

Die 13 Presets sind im Dorf aktiv (`src/scene/VillageCharacters.tsx`). Acht Erwachsene wandern in
gleichmäßigem Abstand entlang der blauen Route (über die Brücke und um den Weihnachtsbaum), die fünf
Kinder entlang der orangen Route im vorderen Dorfplatz. Die Routen stammen aus der vom Nutzer
markierten Draufsicht (`characterRoutes.ts`). Die Figuren folgen der Rundstrecke mit ausgerichtetem
Blick, schweben leicht über dem Untergrund, wippen auf und ab und neigen sich beim Gehen. Auf der
Brücke folgen sie der erhöhten Decksfläche und passen sich am Brückenende weich der Schneehöhe an.
Die Ausgangs-Referenzcrops liegen weiterhin unter `character_references/`.

Der Rentierhund (`ReindeerDog`) steht still, mittig vor dem Schlitten, mit Blick in Fahrtrichtung. Seine
rote Nase leuchtet. Er ist kein HumanKit-Preset und läuft nicht mit den animierten Figuren. Im Labor
lässt er sich mit `/?lab=dog&angle=0&zoom=1000` ansehen.

Auf dem schmalen Holzkranz rund um das Dorf verläuft eine kreisförmige Spielzeugeisenbahn: zwei goldene
Schienen mit hölzernen Schwellen. Der Weihnachtszug aus der gelieferten `TrainKit.tsx` fährt mit allen
fünf Wagen endlos rundherum (ca. 90 Sekunden pro Runde). Jeder Wagen folgt tangential seiner eigenen
Bogenposition, damit auch die langen Wagen sauber in der Kurve liegen. Die Fenster der Personenwagen und
der Führerkanzel leuchten mit demselben warmen Leuchtmaterial wie die Häuserfenster. Eine kleine goldene
Frontlaterne mit weichem Lichtschein und warmem Lichtkegel sitzt vorn an der Dampflok. Der gesamte Zug
ist doppelt so groß wie ursprünglich; Spurweite, Schwellenlänge und Wagenabstände wurden passend
mitverdoppelt, die Runde dauert weiterhin etwa 90 Sekunden.

### Weißes Charakter-Labor

Jedes Preset lässt sich einzeln vor rein weißem Hintergrund prüfen – z. B. mit
`/?lab=char02&angle=45&zoom=1050`. Mit `angle=0…315` sind acht echte 3D-Ansichten möglich. Die
Identifikatoren der bisherigen Figuren (z. B. `father-mustard-beanie`) werden im Labor auf die
entsprechenden `char…`-Presets abgebildet.

## Technik

* Vite + React + TypeScript, `three`, `@react-three/fiber`, `@react-three/drei`, `@react-three/postprocessing` (Bloom)
* Prozedural gebautes Low-Poly-Dorf (keine externen 3D-Dateien): Fachwerk-Backhaus mit Ziegeldach, Schneeläden und Laternen,
  Uhrturm mit angebauter Kapelle, offener Oktogonal-Pavillon, gemauerte Bogenbrücke mit Kopfsteinpflaster, vereiste Teichfläche
  mit Glanzlichtern sowie weihnachtlich geschmückte Tannen
* Beim Backhaus sind Seitenwände und Eckständer leicht vom steinernen Sockelband abgesetzt, damit beim Drehen
  keine deckungsgleichen Flächen flimmern
* Weiche Winterbeleuchtung mit warmen Lichtpools auf Schnee und Eis, dichterem Schneefall (1400 statt 480 Flocken,
  gleiche Fallgeschwindigkeit), Bokeh-Lichtern im Hintergrund und einer dezenten Vignette mit warmem Zentrum
  und dunkleren Rändern (hinter allen Bedienelementen)
* Die 13 HumanKit-Charaktere laufen animiert auf zwei Rundwegen durchs Dorf; der weiße Charakter-Labor
  bleibt zum Einzelprüfen der Presets erhalten
* Die gesamte Oberfläche nutzt die lokal eingebundene Schrift Dancing Script; der geöffnete Vordergrundkasten
  verschwindet, sobald die Erinnerung erscheint, damit das Dorf hinter dem Medium sichtbar bleibt
* Keine Hintergrundmusik oder Soundeffekte; Videos spielen mit ihrem Originalton. Über „Ton aus / Ton an“
  lässt sich der Ton pro Video umschalten. Blockiert ein mobiler Browser das automatische Abspielen mit Ton,
  läuft das Video stumm weiter und ein hervorgehobenes „Ton an“ schaltet den Ton per Fingertipp dazu.
* Portrait-only: auf großen Bildschirmen steckt die App in einem zentrierten 9:16-Handyrahmen
