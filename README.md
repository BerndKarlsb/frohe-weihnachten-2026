# 🎄 Weihnachtsdorf Geschenkesuche

Interaktives 3D-Weihnachtsspiel (Three.js / React Three Fiber) für Mama und Papa.
Ein verschneites Miniaturdorf dreht sich wie ein Plattenteller – in 14 identischen roten Geschenken
sind 13 Erinnerungen (Fotos/Videos) und **ein** echtes Geschenk (Gutschein) versteckt.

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
   Aktuell sind 13 Erinnerungen und damit **14 Geschenke** eingetragen (Maximum: 13 Erinnerungen + 1 Gutschein).
5. `git add . && git commit -m "Echte Geschenke" && git push` – nach ca. 1 Minute ist der Link aktualisiert.

> Tipp: Öffne die Seite am Handy im Hochformat und spiele einmal komplett mit „Für Mama“ **und** „Für Papa“ durch.

### Platzhalter neu erzeugen

`npm run media` erzeugt die früheren Platzhalter neu und überschreibt dabei `public/media/config.json`.
Für die echten Medien ist das nicht nötig.

## Spielablauf

1. **Startbildschirm:** „Für Mama“ oder „Für Papa“ wählen. Danach zeigt eine kurze Animation (gut 3 Sekunden)
   die drei Gesten: Dorf drehen, zoomen und die Kamera kippen.
2. **Suchen:** Dorf waagerecht mit dem Finger drehen, senkrecht ziehen zum Kippen der Kamera (bis unter die Dächer),
   mit zwei Fingern (bzw. Mausrad) zoomen, Geschenke antippen.
   Das Dorf lässt sich nicht verschieben – der Drehpunkt bleibt immer in der Mitte. Sind nach 8 Sekunden keine
   unentdeckten Geschenke sichtbar, erscheint der Hinweis „↔ Dorf drehen“.
3. **Falsche Geschenke (1–13):** Foto/Video bildschirmfüllend im passenden Seitenverhältnis, mit der Bedienleiste
   („Ups, falsches Geschenk aufgemacht. Aber dafür eine schöne Erinnerung von diesem Jahr gefunden.“ →
   „Weiter suchen“) über dem Medium.
4. **Das letzte Geschenk:** Der persönliche Gutschein mit Feuerwerk, „Gutschein speichern“ und „Nochmal von vorne“.

Welches der 14 Geschenke das „echte“ ist, wird nicht vorab festgelegt: Das zuletzt geöffnete Geschenk ist immer das echte.

## Charaktere

Die Figuren aus `character_reference.jpeg` sind als eigene Low-Poly-Figuren umgesetzt:

* **Großeltern:** graubärtiger Opa im blaugrauen Mantel, Oma mit grauem Bob, cremefarbenem Schal und rotem Mantel,
  Opa mit runder Brille und blauem Schal
* **Eltern:** bärtiger Papa mit runder Brille und senffarbener Pommelmütze, blonde Mama mit goldener Mütze
* **Kinder & Jugendliche:** junger Mann in grüner Mütze, blondes Mädchen in Gold, dunkelhaariges Mädchen in Bernstein,
  vier Jungen in blauen, grünen, orangefarbenen und grauen Hoodies sowie das Baby in Pink
* **Hund:** schwarzer Hund mit verzweigtem Rentiergeweih und roter Nase

Alle 13 Figuren und der Hund stehen in drei Reihen auf der verbreiterten Bogenbrücke: die Kinder mit dem Baby
vorn, die Eltern in der Mitte, die Großeltern hinten und der Hund am Ende der Gruppe. Die Figuren haben
zusätzliche Details wie gestrickte Mützen, Haarlocken, Schals mit Fransen, runde Brillen, Bärte, Hoodie-Kapuzen
mit Kordeln und Ärmelbündchen erhalten. Körperform, Breite und relative Größe jeder Figur wurden an den
Silhouetten der Referenz ausgerichtet.

Für den direkten Vergleich liegt unter `character_references/` für jede Figur ein eigener, aus
`character_reference.jpeg` ausgeschnittener Referenz-Crop. Die Gesichter, Haare, Mützen, Bärte und Schals
wurden anschließend mit diesen Einzelreferenzen neu modelliert und erst nach der Prüfung wieder auf die
Brücke gesetzt.

### Weißes Charakter-Labor

Jede Figur lässt sich einzeln vor rein weißem Hintergrund prüfen – z. B. mit
`/?lab=father-mustard-beanie&angle=45&zoom=1100`. Mit `angle=0…315` sind acht Rundum-Ansichten
(vorn, 45°, seitlich, hinten …) möglich. Die Übersichtssheets in `artifacts/character-lab/final/`
enthalten Kacheln für alle 14 Figuren und alle acht Blickwinkel; die jeweilige Einzelreferenz liegt
als `character_references/<name>.png` daneben.

## Technik

* Vite + React + TypeScript, `three`, `@react-three/fiber`, `@react-three/drei`, `@react-three/postprocessing` (Bloom)
* Prozedural gebautes Low-Poly-Dorf (keine externen 3D-Dateien): Fachwerk-Backhaus mit Ziegeldach, Schneeläden und Laternen,
  Uhrturm mit angebauter Kapelle, offener Oktogonal-Pavillon, gemauerte Bogenbrücke mit Kopfsteinpflaster, vereiste Teichfläche
  mit Glanzlichtern sowie weihnachtlich geschmückte Tannen
* Weiche Winterbeleuchtung mit warmen Lichtpools auf Schnee und Eis, funkelndem Schneefall und Bokeh-Lichtern im Hintergrund
* 13 handgebaute Low-Poly-Figuren aus der Charakter-Referenz (Großeltern, Eltern, Kinder, Baby) sowie ein schwarzer
  Hund mit Rentiergeweih und roter Nase; die ganze Familie steht gemeinsam auf der verbreiterten Bogenbrücke
* Keine Hintergrundmusik oder Soundeffekte; Videos spielen mit ihrem Originalton. Über „Ton aus / Ton an“
  lässt sich der Ton pro Video umschalten. Blockiert ein mobiler Browser das automatische Abspielen mit Ton,
  läuft das Video stumm weiter und ein hervorgehobenes „Ton an“ schaltet den Ton per Fingertipp dazu.
* Portrait-only: auf großen Bildschirmen steckt die App in einem zentrierten 9:16-Handyrahmen
