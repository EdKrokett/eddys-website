# Audit-Perspektiven

Spezifische Fragen für Code-Reviews und Audits. Jede Perspektive beleuchtet einen anderen blinden Fleck. „Prüfe auf Fehler" findet nach Runde 3 nichts. Eine SPEZIFISCHE Frage findet in Runde 5 noch Bugs.

**Pflicht:** Bei jedem Bugfix (siehe `error-catalog.md`) eine neue Perspektive ableiten.
**Anwendung:** Pro Review EINE Perspektive wählen und konsequent durchziehen, nicht alle auf einmal.

---

## Baseline-Perspektiven (allgemeine Best Practices)

### Datenintegrität

- Kann ein Wert von der WordPress-API `null`/`undefined`/leerer String sein, wo der Code einen Wert annimmt?
- Ist das gecachte Ergebnis (`wpCache.ts`) noch konsistent mit dem, was WordPress gerade liefert, oder zeigt die Seite veraltete Inhalte, wo Frische erwartet wird?

### Fehlerbehandlung

- Wird der Fehlerfall **sichtbar**? Oder wird er stillschweigend verschluckt?
- Was passiert, wenn `eduard-andrae.de` nicht erreichbar ist oder einen unerwarteten Status liefert?
- Gibt es ein `try/catch` das zu breit fängt?

### Tests

- Können Test-Assertions **falsch-positiv matchen**? (`assert result` statt eines konkreten Werts)
- Gibt es einen Testfall mit Sonderzeichen, der die echte Welt simuliert? (`Ö`, `<script>`, `"`)

### Optik/Design

- Ist die Umsetzung noch die BOLD-Aussage aus der Design-Entscheidung, oder ist sie im Weg des geringsten Widerstands in Richtung generischer Nuxt-UI-Defaults zurückgerutscht?
- Funktioniert die Seite auch ohne JavaScript-Hydration (Loading-Flash, Layout-Shift)?

---

## Projektspezifische Perspektiven

### SSR/Hydration (abgeleitet 2026-08-26)

- Liest dieser Code `useFetch`-Daten zu einem Zeitpunkt, zu dem sie noch der Default sein
  können? Watcher mit `immediate: true` und Code direkt nach dem `useFetch`-Aufruf laufen
  serverseitig **vor** dem Auflösen — abgeleitete Werte gehören in ein `computed`.
- Kann eine Bedingung im Template auf Server und Client zu unterschiedlichen Zweigen führen?
  (Zeit, Zufall, Reihenfolge von Effekten, Locale-abhängige Formatierung.)

### Duplizierte Wahrheit (abgeleitet 2026-08-26)

- Dupliziert diese Liste/Konstante Wissen, das das Framework oder eine andere Quelle schon
  hat? Handgepflegte Routen-, Feld- oder Seiten-Listen laufen dem Original zwangsläufig
  hinterher — gibt es einen Mechanismus, der dieselbe Information aus erster Hand liefert?

### Migration & Altbestand (abgeleitet 2026-08-26)

- Welche Daten wurden VOR einer Umstellung erzeugt und tragen den alten Zustand noch in sich?
  Konfigurationsänderungen (WP_HOME, Env-Vars, Feature-Flags) wirken meist nur auf **neu**
  erzeugte Inhalte, nicht rückwirkend auf gespeicherte.
- Was an dieser Änderung funktioniert nur deshalb, weil eine Übergangslösung (Redirect,
  Alias, Weiterleitung) noch aktiv ist — und bricht, sobald sie abgeschaltet wird?

### Build gegen Entwicklung (abgeleitet 2026-10-19)

- Läuft ein neuer Import auch im Produktions-Build, oder nur im Dev-Server und in Vitest?
  Relative Pfade über die Grenze `app/` → `shared/` stimmen im SSR-Bundle nicht mehr.
  Laufzeit-Importe aus `shared/` über `#shared/…` (in `vitest.config.ts` als Alias
  hinterlegt). Prüfmethode: `npm run build` vor dem Push, nicht erst im Hook.

### Styling-Kollisionen (abgeleitet 2026-08-26)

- Setzt eine Scoped-Regel dieselbe CSS-Property wie eine Tailwind-Utility am selben Element?
  Bei gleicher Spezifität gewinnt das später eingebundene Stylesheet — Scoped Styles schlagen
  Utilities, responsive Utility-Präfixe wirken dann nicht mehr.
- Trägt das Wurzelelement einer gemeinsam genutzten Komponente einen Klassennamen, den auch
  eine Seite für sich benutzt? Die Wurzel bekommt das Scope-Attribut der Elternseite mit,
  deren scoped Regeln greifen dann auch dort (`.head` auf /1apreis, 19.10.2026).
  Prüfmethode: Wurzelklassen der Komponenten gegen die scoped Selektoren der Seiten
  abgleichen, die sie einbinden.
- Gilt eine Regel, die für Bilder gedacht ist, auch für Elemente ohne eigene Proportion
  (iframe, video ohne Metadaten, object)? `height: auto` wird dort zu 150px
  (Videos im Blog, 19.10.2026).
- Deckt eine Regel für WordPress-Inhalte nur das Gutenberg-Markup ab (`.wp-block-*`)?
  Der Blog hat 20 Jahre Altbestand aus dem klassischen Editor mit nacktem HTML.
  Prüfmethode: alle Beiträge per REST-API holen und das betroffene Element auszählen,
  getrennt nach mit und ohne Block-Hülle.
- Welche CSS-Klassen liefert eine Fremdquelle (WordPress-Blöcke, eingebettete Widgets) mit,
  für die wir keine Regeln definiert haben? Fehlendes Layout-CSS sieht aus wie ein Bug im
  Inhalt, nicht wie eine Lücke im Stylesheet.

### Farbe & Kontrast (abgeleitet 2026-08-26)

- Ist der Kontrast jeder Farbkombination nachgerechnet statt geschätzt? WCAG AA verlangt
  4,5:1 für Fließtext und 3:1 für große Schrift. Besonders prüfen: Akzentfarben auf dunklem
  Grund und Text auf farbigen Flächen — weiße Schrift auf einer mittelhellen Fläche ist
  fast immer zu schwach.
- Wird eine Farbe, die nur als Dekoration gedacht war, irgendwo doch für kleine Schrift
  verwendet (Meta-Zeilen, Labels, Zeitangaben)?

### Effekte ohne Scroll-Kontext (abgeleitet 2026-08-26)

- Was passiert mit diesem Effekt, wenn nicht gescrollt werden kann — Druckansicht,
  Vollseiten-Screenshot, Reader-Modus, sehr hohes Viewport?
- Startet eine Animation bei `opacity: 0` oder `visibility: hidden`? Dann ist der
  Ausfallmodus „Inhalt komplett unsichtbar" — gibt es einen Reset, der das auffängt?

### Animation & Transformationen (abgeleitet 2026-08-26)

- Ist bei einer Rotation der Drehpunkt **gemessen** worden, oder wurde nur das Standbild
  betrachtet? Ein falscher `transform-origin` sieht im ersten Frame korrekt aus und fällt
  erst im Lauf auf. Prüfmethode: Bounding-Box-Mittelpunkt des bewegten Elements über
  mehrere Zeitpunkte protokollieren und gegen den erwarteten Drehpunkt halten.
- Bei SVG: Stimmt das Zusammenspiel aus `transform-box` und `transform-origin`?
  Prozentwerte beziehen sich auf die GRÖSSE der viewBox, wirken aber im
  Nutzerkoordinatensystem — bei einer auf `0 0` zentrierten viewBox ist `center` falsch.
- Verdeckt ein anderes Element den bewegten Teil? Eine Animation, die hinter einem Bild
  läuft, ist genauso kaputt wie eine, die gar nicht läuft.

### Caching & Laufzeitumgebung (abgeleitet 2026-08-27)

- Überlebt die Cache-Schicht den Prozess, der sie hält? Ein modul-globaler In-Memory-Cache
  ist auf Serverless nach jedem Cold Start leer — er verdeckt das Problem im Test (warm)
  und zeigt es im Betrieb (kalt). Prüfmethode: `x-vercel-cache` und die Streuung der TTFB
  über mehrere Aufrufe ansehen, nicht den Mittelwert.
- Ist der kalte Pfad **wirklich kalt** gemessen worden? Ein Cache-Buster als Query-Parameter
  wirkt nur, wenn er auch im Cache-Key landet. Bei `withWpCache` besteht der Key aus
  `limit`/`page` — jeder andere Parameter wird ignoriert und die Messung ist stillschweigend
  warm. Prüfmethode: einen bis dahin unbenutzten Wert der schlüsselbildenden Parameter nehmen.
- Wo läuft die Function geografisch, gemessen an ihrem Origin? `x-vercel-id: fra1::iad1::…`
  heißt Edge in Frankfurt, Ausführung in US-Ost. Liegt die Datenquelle in Europa, kostet
  jeder Cache-Miss zwei Atlantiküberquerungen.
- Fordert der Fremd-API-Aufruf nur die Felder an, die danach auch gemappt werden? WordPress
  liefert ohne `_fields` jedes `content.rendered` voll mit — bei 24 Posts 743 KB statt 226 KB.
  Achtung: `_fields` filtert auch bei gesetztem `_embed`, `_embedded` muss also explizit in
  der Liste stehen.
- Lässt sich die Optik-Referenz aus einem anderen Repo überhaupt übertragen, oder hängt ihre
  Performance an der Laufzeitumgebung (langlebiger Container vs. Serverless)? Erst die
  Deployment-Form vergleichen, dann den Code.

### Bilder & sich wiederholende Layouts (abgeleitet 2026-08-27)

- Stimmt die tatsächlich geladene Bildbreite mit der Anzeigegröße überein — auf der
  **Live-Plattform** gemessen, nicht lokal? Lokal läuft IPX und bedient jede Breite exakt;
  auf Vercel rundet der Provider auf `image.screens` auf und liefert still zu große
  Dateien. Prüfmethode: `naturalWidth` gegen `getBoundingClientRect().width` im Browser,
  oder das `srcset` der Live-Seite ansehen.
- Zeigen die Einträge eines `srcset` überhaupt auf verschiedene Dateien? Rundet der
  Provider 1x und 2x auf denselben Wert auf, ist die zweite Dichte wirkungslos und
  verdoppelt nur die Markup-Größe.
- Bei einer per Verdopplung (`[...items, ...items]`) gebauten Endlosschleife: Passen mehr
  Elemente gleichzeitig ins Sichtfenster, als es einzigartige gibt? Dann ist die
  Wiederholung permanent sichtbar. Prüfmethode: Sichtfensterhöhe durch (Elementhöhe + gap).
- Ist der Bedarf gegenläufig zur Elementgröße? Bei Kachelwänden braucht der KLEINE Screen
  mehr Bilder, nicht weniger — feste Mobile-/Desktop-Werte treffen dann beides daneben.
- Spiegelt eine JS-Konstante einen CSS-Wert (gap, inset, aspect-ratio, min-height)? Dann
  gehört an beide Stellen ein Verweis auf die jeweils andere — sonst rechnet die Logik
  nach der nächsten Layout-Änderung an der Realität vorbei.

### SSR-Konsistenz & aufklappbare Inhalte (abgeleitet 2026-08-30)

- Hängt ein gerenderter Wert an `Date`, `Math.random` oder `window`? Dann läuft er zwischen
  Server- und Client-Render auseinander, sobald sich die Quelle dazwischen ändert — bei
  Jahreszahlen einmal pro Jahreswechsel, also selten genug, um jeden Test zu überleben.
  Prüfmethode: nach `new Date(`, `Date.now(`, `Math.random(` in `app/` greppen und für jeden
  Treffer fragen, ob er im Template landet. Fix ist nicht „im Client neu rechnen", sondern
  den Serverwert per `useState` in den Payload serialisieren.
- Ist ein eingeklappter Inhalt wirklich nur eingeklappt — oder gar nicht im DOM? `v-if`
  entfernt ihn für Suchmaschinen, Vorlesesoftware, „Auf Seite suchen" und den Drucker.
  Für Inhalte, die zum Seitenzweck gehören (ein Lebenslauf ist keine Zusatzinfo), gehört
  die Höhe per CSS auf 0, nicht der Knoten aus dem Baum.
- Deckt die Druckansicht auch die **neuen** Zuklapp-Zustände ab? Der Print-Block muss jeden
  Mechanismus einzeln aufheben (`opacity`, `transform`, `grid-template-rows`, `max-height`).
  Ein bestehender Block ist kein Beweis, dass er den zuletzt gebauten Mechanismus kennt.
  Prüfmethode: Cmd+P, nicht Code lesen.
- Beobachtet eine Scroll-/Sichtbarkeitslogik mehrere Elemente? Dann ist die Reihenfolge der
  Callbacks **nicht** die Dokumentreihenfolge — wer „zuletzt gemeldet" als „aktuell" nimmt,
  bekommt beim schnellen Scrollen die falsche Markierung. Und für „nichts sichtbar" braucht
  es eine ausdrückliche Regel, sonst flackert die Anzeige an jeder Grenze.
- Zeichnet eine Zeitachse Einträge, die sich überlappen können? Überlappung ist bei
  Lebensläufen der Normalfall (Nebentätigkeit, Übergabephase), nicht die Ausnahme. Eine
  einzeilige Achse überzeichnet sie still. Prüfmethode: das Datenmodell nach zwei Einträgen
  ohne Endwert durchsuchen.

### Suche, Filter & Cache-Schlüssel (abgeleitet 2026-08-30)

- Gibt es einen zweiten Filter derselben Bauart daneben? Suche und Kategorie hatten
  denselben Fehler, aber nur die Suche fiel auf — der Chip zeigte plausible 2 Treffer
  statt der 5 aus dem Archiv. Ein Filter, der zu wenig zeigt, sieht nie kaputt aus.
- Entscheidet eine Liste anhand der geladenen Daten, welche **Bedienelemente** überhaupt
  erscheinen? Dann verschwindet ein Chip, sobald der geladene Ausschnitt gerade nichts
  dazu enthält. Für eine kuratierte Liste ist das eine Prüfung am falschen Ort.

- Kennt der Filter die Grundgesamtheit, über die er urteilt? Ein clientseitiger Filter über
  eine paginierte Liste beurteilt nur den nachgeladenen Ausschnitt und meldet für den Rest
  „keine Treffer" — bei 30 von 242 Beiträgen also für 88 % des Archivs. Prüfmethode: nach
  einem Begriff suchen, der nachweislich nur im ältesten Teil des Archivs vorkommt.
- Wird ein Serverergebnis danach noch einmal clientseitig gefiltert? Wenn die Serversuche
  mehr Felder kennt (WordPress durchsucht den Volltext), wirft der zweite Filter genau die
  Treffer weg, für die man auf den Server gegangen ist — und stellt den Bug still wieder her.
- Geht ein Wert von außen in einen Cache-Key, Dateinamen oder Storage-Pfad? `:` wird von
  unstorage zu einer Verzeichnisebene, `/` erst recht. Ein variables Segment gehört an eine
  feste Position und kodiert oder gehasht dorthin, sonst bestimmt der Besucher die
  Pfadstruktur. Prüfmethode: nach `withWpCache(` greppen und je Aufruf fragen, welcher Teil
  des Keys vom Besucher stammt.
- Wird ein Schreibfehler nur geloggt? Dann fällt sein Ausfall im Betrieb niemandem auf.
  Nach jeder Änderung an Cache-Keys einmal ins Dev-Log sehen, statt auf einen roten Test zu
  warten, den es für „hat leider nichts gespeichert" nicht gibt.
- Liest eine per ISR gecachte Seite Query-Parameter? Dann teilen sich alle Varianten einen
  Edge-Eintrag und der nächste Besucher bekommt das Ergebnis des vorigen. Suche und Filter
  gehören hinter die Hydration.
- Pflegt der Code eine Liste, deren Wahrheit in einem **Fremdsystem** liegt (Kategorien,
  Tags, Autoren aus WordPress)? Dann driftet sie, sobald dort etwas angelegt wird, und kein
  Test schlägt an — er kennt dieselbe Kopie. Prüffragen an den Kommentar darüber: Steht da,
  dass die Liste kuratiert und nicht vollständig ist? Ist jede Auslassung begründet? Steht
  da, wo man ergänzt? Prüfmethode: die Taxonomie einmal live abfragen
  (`/wp-json/wp/v2/categories`) und mit der Liste im Code abgleichen.
- Liest sich ein Kommentar wie eine **Bestandsaufnahme** („der Blog hat vier Kategorien")?
  Solche Sätze altern still und verwandeln sich in Falschaussagen, die niemand prüft. Ein
  Kommentar sollte sagen, was zu tun ist, nicht was gerade zufällig zutrifft.

### Bildauslieferung (abgeleitet 2026-09-11)

- Ist `width` bei `NuxtImg` als reiner Layout-Hinweis gemeint, wirkt aber als **angeforderte
  Breite**? Trägt man dort die Originalbreite eines Bildes ein, rundet der Vercel-Provider
  auf den nächsten erlaubten `screens`-Wert auf und rechnet das Bild über seine eigene
  Auflösung hinaus hoch. Prüfmethode: `srcset` im gerenderten HTML gegen die echten
  Bildmaße halten (`file public/images/...`).
- Welches Format verlässt den Server wirklich? Ohne `format` liefert IPX das Quellformat
  aus, bei Screenshots also PNG — hier war das der Unterschied zwischen 1428 KB und 259 KB.
  Prüfmethode: `curl -o /dev/null -w "%{content_type} %{size_download}"` auf eine URL aus
  dem `srcset`, und das `&amp;` darin vorher zu `&` dekodieren, sonst misst man eine andere
  Variante als die, die der Browser lädt.
- Beschreibt der `sizes`-String wirklich das, was das CSS tut? Ein Eintrag, den @nuxt/image
  nicht versteht, wirft keinen Fehler, sondern erzeugt still unbrauchbare Kandidaten
  (`1w`, `2w`) im `srcset`.

### Aufklappbare Bereiche (abgeleitet 2026-09-11)

- Enthält ein per CSS zugeklappter Bereich etwas **Fokussierbares**? `grid-template-rows: 0fr`
  plus `overflow: hidden` versteckt nur optisch; Links und Buttons darin bleiben mit der
  Tab-Taste erreichbar, und der Fokus landet im Unsichtbaren. Prüfmethode: die Seite einmal
  nur mit Tab durchlaufen. Gegenmittel ist `tabindex="-1"` im geschlossenen Zustand — `inert`
  am Panel nur dann, wenn der Inhalt auch aus dem Accessibility-Tree verschwinden darf.
- Liegt ein neues interaktives Element **innerhalb** des Toggle-`<button>`? Verschachtelte
  interaktive Elemente sind für Tastatur und Vorlesesoftware kaputt; der Inhalt gehört ins
  Panel daneben, nicht in den Schalter.

### Verbrauchsmodelle (abgeleitet 2026-09-11)

- Kostet diese Operation **pro Aufruf** oder **pro Ergebnis**? Bei allem, was gecacht wird,
  entscheidet die TTL über den Verbrauch, nicht die Zahl der Objekte. Prüffrage: Wie oft
  läuft derselbe Abruf durch, wenn er dauerhaft Traffic bekommt?
- Steht der TTL-Default in `node_modules` statt im Projekt? Dann ist er unsichtbar und
  niemand überprüft ihn. Prüfmethode: Den Wert im erzeugten Build-Output nachsehen, nicht
  in der Konfiguration — `NITRO_PRESET=vercel npm run build` und dann
  `.vercel/output/config.json` lesen.
- Hängt die Cache-Dauer von einem Header ab, den ein **fremder** Server schickt? Fehlt er,
  greift still der Default. Prüfmethode: `curl -sI` auf eine echte Quell-URL und nach
  `Cache-Control` sehen, statt anzunehmen, dass ein Webserver schon einen setzt.
- Ist der Fehler daran erkennbar, dass etwas **kaputt** ist? Verbrauchsfehler liefern
  korrekte Ergebnisse und fallen erst beim Limit auf. Ein grüner Test und eine funktionierende
  Seite sind hier kein Beleg — nur die Verbrauchsanzeige des Anbieters ist einer.

### Schrumpfverhalten (abgeleitet 2026-09-12)

- Liegt ein Element mit `overflow-x: auto` in einem **Grid- oder Flex-Container**? Dann
  braucht das Item `min-width: 0`, sonst wächst es mit seinem Inhalt und der Scroll-Container
  wird nie zu schmal, um zu scrollen. Prüffrage: Welches Element wird eigentlich schmaler,
  wenn der Viewport schmaler wird?
- Steht irgendwo ein `min-width` in `rem`? Dann ist die Frage nicht, ob es passt, sondern ab
  welcher Viewport-Breite es nicht mehr passt, und was dann nachgibt.
- Beweist ein Screenshot einen Überlauf? Nein. Chrome im alten Headless-Modus und Playwright
  mit `fullPage: true` erzeugen beide Bilder, die wie ein Überlauf aussehen, ohne dass einer
  vorliegt — und `fullPage` rendert zusätzlich alle `reveal`-Elemente unsichtbar, weil
  `animation-timeline: view()` dabei nie in den Range kommt. Prüfmethode: im echten Viewport
  `document.documentElement.scrollWidth > clientWidth` messen und die betroffenen Elemente
  über `getBoundingClientRect().right` benennen lassen.
- Ist eine Einblend-Animation an `animation-timeline: view()` gehängt? Dann zusätzlich die
  berechnete `opacity` nach echtem `scrollIntoViewIfNeeded()` messen, bevor irgendetwas an
  der Animation geändert wird. Ein leerer Screenshot ist hier kein Befund.

### Beschnitt statt Überlauf (abgeleitet 2026-09-12)

- Enthält ein SVG `<text>`? Dann ist die viewBox ein **Beschnitt**, kein Container: Zu kurz
  bemessen verschwindet Text spurlos, ohne Bildlaufleiste, Build-Warnung oder Lint-Fehler.
  Prüffrage: Welcher ist der längste Wert, der hier je stehen kann, und wie breit ist er in
  der tatsächlich gesetzten Schrift?
- Wird eine Textbreite im Code **geschätzt**? Dann gehört die Rechnung als Kommentar daneben
  (Zeichenzahl × Zeichenbreite × Sperrung), damit der nächste Eintrag mit einem längeren
  Namen auffällt, bevor er abgeschnitten wird.
- Gilt allgemein: Kommt der Inhalt aus einer Datenliste, die wachsen kann? Dann ist die
  Frage nicht, ob der heutige Bestand passt, sondern welcher Wert ihn sprengen würde.

### Neue Seiten hinter einer 301-Catch-all (abgeleitet 2026-09-12)

Beobachtet beim Livegang von `/werkbank`: Zwischen Push und fertigem Vercel-Build lieferte
die Catch-all-Route (`app/pages/[...slug].vue`) für den neuen Pfad einen **301 auf
blog.eduard-andrae.de**. Ein 301 ist ein *permanenter* Redirect: Browser merken ihn sich und
fragen die URL nicht erneut ab, auch nachdem die Seite längst existiert. Zusätzlich hielt
Vercels Edge-Cache die Weiterleitung noch, als das Deployment schon `READY` war — ein Abruf
mit Cache-Buster lieferte bereits 200, der ohne noch 301.

- Wurde der neue Pfad **vor** dem Deployment schon einmal aufgerufen? Dann hat dieser Browser
  den 301 gespeichert. Prüfmethode: privates Fenster oder `?cb=$(date +%s)` anhängen; ein
  Unterschied zwischen beiden Abrufen ist der Beweis, nicht die Vermutung.
- Ist das Deployment wirklich live, oder antwortet nur der Edge-Cache? Prüfmethode:
  `readyState` über die Vercel-API abfragen UND parallel mit Cache-Buster abrufen.
- Grundsätzlich: Vor dem Ankündigen einer neuen URL erst prüfen, ob sie ohne Cache-Buster
  200 liefert. Eine frisch geteilte URL, die bei den ersten Lesern auf dem Blog landet, ist
  für diese Leser dauerhaft kaputt.

Nicht geändert wurde der 301 selbst: Für die echten Alt-URLs aus 20 Jahren WordPress ist er
richtig, und ein 302 würde deren Ranking-Übertragung verschenken. Der Preis ist dieses
Zeitfenster beim Anlegen jeder neuen Seite.

## Was steht zwischen Auslöser und Ergebnis?

Aus dem Kommentar-Webhook vom 16.09.2026 (`docs/error-catalog.md`). Anzuwenden auf jeden
Mechanismus, der etwas „sofort" aktualisieren soll: Webhook, Purge, manueller Refresh-Knopf,
Neuladen nach dem Speichern.

- Welche Caches liegen auf dem Weg zwischen dem Auslöser und dem, was der Besucher sieht?
  Jeden einzeln benennen, nicht nur den offensichtlichen. Prüfmethode: den Pfad rückwärts
  abgehen — Browser, CDN, ISR/Prerender, In-Memory, Upstream.
- Für jeden dieser Caches: Erreicht die Invalidierung ihn wirklich, oder nur die Instanz,
  in der sie zufällig läuft? Alles, was modul-global im Speicher liegt, gilt pro Prozess.
  Ein `delete` auf so einem Cache ist eine Wette, keine Garantie.
- Was passiert im Fehlerfall — bleibt der alte Stand einfach stehen, oder wird er neu
  festgeschrieben? Ein Refresh-Mechanismus, der alte Daten in einen frischen Cache-Eintrag
  schreibt, macht das Problem länger statt kürzer. Das ist der schlimmere Ausgang und der
  unauffälligere.
- Meldet der Mechanismus Erfolg, obwohl nichts passiert ist? Ein fehlender Token, ein
  ignorierter Header, ein Cache-Treffer: alles drei antwortet mit 200. Prüfmethode: einen
  Wert aus dem Ergebnis zurückgeben, an dem man den Unterschied sieht (`x-vercel-cache`,
  Zeitstempel, Anzahl) — nicht nur den Status.

## In wie vielen Fassungen existiert das?

Aus der vergessenen Payload-Datei vom 16.09.2026 (`docs/error-catalog.md`). Anzuwenden,
wenn eine Ressource gezielt geleert, ersetzt oder neu gebaut wird.

- Existiert das, was ich anfasse, an mehr als einer Stelle? Eine Nuxt-Seite liegt als HTML
  **und** als `_payload.json` am Edge, ein Bild in mehreren Größen, ein Text in mehreren
  Sprachen. Prüfmethode: nachsehen, was der Build tatsächlich erzeugt hat — bei Vercel
  listet `.vercel/output/functions/` jeden einzeln gecachten Pfad.
- Auf welchem Weg erreicht ein Besucher die jeweilige Fassung? Wenn zwei Wege zu
  unterschiedlichen Dateien führen (Direktaufruf gegen Klick im Menü), müssen beide
  behandelt werden.
- **Prüft mein Test dieselbe Fassung, die der Fehler betrifft?** Das ist die eigentliche
  Falle: Ein Fix, der nur das HTML erneuert, sieht bei jeder Kontrolle per `curl` auf die
  URL richtig aus. Der Fehler überlebt seine eigene Verifikation. Prüfmethode: den Weg
  nachstellen, den ein Besucher nimmt, nicht den bequemsten.

## Was tut der Helfer, wenn er nicht kann?

Aus dem Bild-Proxy vom 19.10.2026 (`docs/error-catalog.md`). Anzuwenden, wenn ein fremder
Helfer (Composable, Bibliotheksfunktion, Provider) eine Schutzwirkung liefern soll: Proxy,
Escaping, Sanitizing, Umschreiben von URLs.

- Was gibt der Helfer zurück, wenn die Eingabe außerhalb seiner Konfiguration liegt? Fehler,
  leerer Wert oder **still das Original**? Der dritte Fall ist der gefährliche, weil das
  Ergebnis plausibel aussieht. Prüfmethode: die Stelle im Quellcode unter `node_modules`
  lesen, nicht die Doku; dort nach frühen `return`s mit der Eingabe suchen.
- Hängen zwei Stellen an derselben Liste (Konfiguration und Code, der sie voraussetzt)?
  Dann gehört die Liste in eine Datei, die beide importieren. Zwei Kopien laufen
  auseinander, sobald jemand eine davon kürzt.
- Ersetzt der Test den Helfer durch einen Stub? Dann prüft er nur den eigenen Code unter
  der Annahme, dass der Helfer immer kann. Mindestens ein Fall gehört an den Rand dieser
  Annahme: eine Eingabe, für die der echte Helfer nicht greift.

## Wer erwähnt, was ich gerade entferne?

Aus dem Zifferblatt-Satz auf `/trusted-blogs` vom 21.10.2026 (`docs/error-catalog.md`).
Anzuwenden, wenn ein sichtbares Element wegfällt, umzieht oder umbenannt wird: Grafik,
Abschnitt, Seite, Seitenname.

- Unter welchen **Wörtern** kennt ein Besucher das Element? Nicht nur der Name im Code
  (dort: der „Bezel“ in `ueber-mich.vue`), sondern das, was im Text steht („Uhr“, „Zifferblatt“, „Werkbank“).
  Prüfmethode: `grep -rni` nach jedem dieser Wörter über `app/` und `docs/`, Treffer in
  Kommentaren von Treffern im Template trennen.
- Steht ein Treffer im sichtbaren Text einer **anderen** Seite? Diese Stellen fallen beim
  Umbau der eigenen Seite nicht auf, weil niemand sie dabei ansieht.
- Stützt sich eine Begründung in `docs/` auf das Element (ein Name, eine Designentscheidung)?
  Dann ist mit dem Element auch die Begründung weg und muss neu geschrieben werden, nicht nur
  sprachlich geglättet.

## Hat der Server wirklich gespeichert, was ich geschickt habe?

Aus dem Laufstatistik-Import vom 01.11.2026 (`docs/error-catalog.md`). Anzuwenden auf jedes
Skript und jeden Endpunkt, der über eine fremde API schreibt.

- Wird nach dem Schreiben das **Echo** der Antwort mit dem Gesendeten verglichen, oder nur
  der HTTP-Status? WordPress antwortet 201, auch wenn es Felder verworfen hat.
- Gibt es einen **Probeschreibvorgang** mit einem einzelnen Datensatz, bevor eine Schleife
  über alle läuft? Ein Fehler beim ersten Eintrag kostet dann einen Datensatz statt 68.
- Bei WordPress-Meta konkret: Unterstützt der Inhaltstyp `custom-fields`?

## Ist das Werkzeug langsam oder der Server?

Aus dem IPv6-Hänger vom 01.11.2026 (`docs/error-catalog.md`).

- Wenn ein Skript gegen WordPress langsam ist: dieselbe Anfrage einmal mit `curl` und einmal
  aus dem Skript messen. Ist nur das Skript langsam, liegt es an der Verbindung, nicht an WordPress.
- Löst der Host auf IPv6 auf (`socket.getaddrinfo`)? Ist diese Adresse von hier erreichbar?
- Ist ein Timeout im Skript so großzügig gewählt, dass er ein Verbindungsproblem als
  „dauert halt“ versteckt?

## Was passiert mit 4-Byte-Zeichen?

Aus dem Emoji-Abbruch beim Laufstatistik-Import vom 01.11.2026 (`docs/error-catalog.md`).
Eddy schreibt Emojis in Notizen, Titel und Kommentare, das ist sein Stil.

- Landet ein Freitextfeld in einer WordPress-Tabelle außerhalb von `wp_posts` (Meta, Optionen,
  eigene Tabellen)? Dann ist der Zeichensatz utf8 statt utf8mb4 möglich: Emojis vorher mit
  `wp_encode_emoji()` umwandeln und beim Ausgeben dekodieren.
- Gibt es im Test oder Probelauf mindestens einen Wert mit Emoji?
- Hinterlässt ein Fehler beim Schreiben einen **halben** Datensatz? WordPress legt den Beitrag
  an, bevor es die Meta-Felder schreibt.

## Was zeigt der Zuschnitt bei einem Hochformat?

Aus dem Halloween-Titelbild vom 01.11.2026 (`docs/error-catalog.md`). Anzuwenden auf jedes
`object-fit: cover` und jedes feste Seitenverhältnis für Bilder, die Eddy hochlädt.

- Mit einem Hochformat (iPhone, 3 : 4) und einem Personenfoto testen, nicht nur mit dem
  Landschaftsbild, das gerade zur Hand ist. Stehen die Köpfe noch im Ausschnitt?
- Kennt die Komponente die Abmessungen des Bildes? WordPress liefert sie in `media_details`.
- Sitzt `object-position` bewusst? Die Standardmitte trifft bei Personen den Oberkörper.

## Wer weckt WP-Cron?

Aus dem verspäteten Statistik-Neubau vom 01.11.2026 (`docs/error-catalog.md`).

- Hängt eine sichtbare Aktualisierung an `wp_schedule_single_event`? Dann läuft sie erst beim
  nächsten Aufruf von WordPress nach dem geplanten Zeitpunkt, nicht zu diesem Zeitpunkt.
- Ist die Aufgabe beim auslösenden Aufruf schon fällig? Mit Vorlauf (`time() + n`) nie.
- Hat der Test WP-Cron von Hand angestoßen (`wp-cron.php`)? Dann hat er genau das
  übersprungen, was im echten Betrieb fehlt. Ohne fremden Aufruf testen.

## Kennt die Umschreibung die neuen Adressen?

Aus dem Blog-Link beim Halloween-Lauf vom 01.11.2026 (`docs/error-catalog.md`).

- Schreibt eine Funktion Adressen einer Domain um, die inzwischen selbst wieder genutzt wird
  (`eduard-andrae.de` nach dem Umzug)? Dann mit einer NEUEN, gültigen Adresse dieser Domain
  testen, nicht nur mit Altlinks.
- Landet eine umgeschriebene Adresse nur deshalb richtig, weil das Ziel sie zufällig umleitet?
  Die Weiterleitungskette mit `curl -I` ansehen, nicht nur den Endstatus.

## Fragt mein Test dieselbe URL an wie der Browser?

Aus dem aufblitzenden Beitragsbild vom 01.11.2026 (`docs/error-catalog.md`).

- Welche URL fordert der Browser wirklich an? Im HTML nachsehen (`data-src`, `<link rel="preload">`)
  oder im Netzwerk-Tab, nicht aus dem Code ableiten. Query-Strings wie die Build-ID hängt
  das Framework an, sie stehen in keiner eigenen Zeile.
- Schlüsselt der Cache auf die volle URL oder nur den Pfad? Bei Vercel-ISR entscheidet
  `allowQuery` in `.vercel/output/functions/*.prerender-config.json`. Fehlt es, ist jede
  Query-Variante ein eigener Eintrag.
- Zeigt die Seite nach dem Laden etwas anderes als im ersten Moment? Dann widersprechen sich
  HTML und Payload. Beide Fassungen mit `curl -I` vergleichen, auf `age` achten.

## Was cacht die Seite, wenn ihre Datenquelle kurz weg ist?

Aus den 171 gecachten 404-Seiten vom 12.11.2026 (`docs/error-catalog.md`).

- Welchen Status liefert die Seite, wenn WordPress nicht antwortet? Lokal prüfen mit
  `NUXT_PUBLIC_WORDPRESS_URL=https://wp-unerreichbar.invalid npx nuxt dev` und vorher
  `.data/kv/wp-cache` beiseitelegen, sonst kommen die Daten aus dem lokalen Cache. Erwartet
  wird 503, nie 404 und nie 200 mit Fehlerhinweis.
- Wird irgendwo `status === 'error'` zu einer 404 oder einem leeren Ergebnis? Eine 404 nur
  nach einer ausdrücklichen 404 der Quelle (`wpLoadErrorStatus`).
- Ruft ein Skript viele Seiten der Live-Seite oder von WordPress ab? Dann gedrosselt und mit
  Abbruch bei gehäuften 5xx-Antworten, und vorher überlegen, was ein Fehlschlag im Cache
  hinterlässt.

## Steht, was im Template steht, auch auf der Seite?

Aus dem Lightbox-Hinweis, der nie angezeigt wurde (13.11.2026, `docs/error-catalog.md`).

- Hat eine Komponente, die ein leeres Element rendert (`<NuxtImg>`, `<NuxtPicture>`, `<Icon>`,
  `<input>`), Kindelemente im Template? Die werden still verworfen. Suche:
  `grep -rn -A3 "<NuxtImg" app | grep -v "/>"`, dann jeden Treffer ansehen, der nicht mit
  `/>` endet.
- Für jeden sichtbaren Text in einem Dialog oder Overlay: im Browser öffnen und nachsehen,
  ob er erscheint. Ein geschlossener `<dialog>` taucht in keinem Seiten-Screenshot auf.

## Führt jeder Link auf die eigene WordPress-Domain noch irgendwohin?

Aus dem Kommentar-Link, der neun Tage auf die eigene Seite zurückführte (22.11.2026,
`docs/error-catalog.md`).

- Welche Stellen verlinken auf das WordPress-Frontend? Suche:
  `grep -rn "blog\.eduard-andrae\.de\|wordpressUrl" app | grep -v "wp-json\|wp-content"`.
  Für jeden Treffer mit `curl -sI <adresse> | grep -i location` nachsehen, wo er landet.
  Landet er auf der Seite, auf der er steht, ist er tot.
- Vor jeder Änderung an Weiterleitungen (Plugin `eddy-headless-redirect`, `routeRules`,
  Catch-all-Route): Nicht nur „Wohin geht jede Adresse?“ fragen, auch „Was konnte man dort
  TUN?“ (kommentieren, suchen, abonnieren, einwilligen). Jede Funktion braucht einen neuen
  Ort oder die bewusste Entscheidung, dass sie entfällt. Tabelle in
  `docs/headless-wordpress.md`, Abschnitt „Nachtrag: Kommentare“.
- Kann man auf der Live-Seite kommentieren? Nach jedem Update des Headless-Plugins und nach
  WordPress-Updates einmal von Hand prüfen, oder ohne Kommentar:
  `curl -s -X POST https://blog.eduard-andrae.de/wp-json/eddy-headless/v1/kommentare -H 'Content-Type: application/json' -d '{}'`
  muss `rest_missing_callback_param` (400) liefern, nicht `rest_no_route`.

## Was liest ein Prüfer außer den Daten, die ich ihm übergebe?

Aus den Kommentaren, die Akismet über die eigene Route als Spam einstufte (28.11.2026,
`docs/error-catalog.md`).

- Wird eine Kernfunktion von WordPress auf einem neuen Weg aufgerufen (eigene REST-Route
  statt Formular, Skript statt Admin-Oberfläche)? Dann für jedes Plugin, das sich einhängt,
  im Quelltext nachsehen, was es aus `$_POST`, `$_SERVER` und Cookies liest. Bei Akismet:
  `grep -n "_POST\|_SERVER" class.akismet.php`. „Dieselbe Funktion“ heißt nicht „dieselbe
  Anfrage“.
- Hat der neue Weg einen Ausgang, den niemand sieht? Für jeden Status, den die Seite dem
  Leser verschweigt (Spam als „wartet auf Freigabe“): Wer erfährt davon, und wie? Ohne
  Antwort braucht es eine Benachrichtigung.
- Stützt sich eine Erklärung („lag am Headless-Browser“) auf eine Messung oder auf eine
  Vermutung? Eine Vermutung über fremde Software lässt sich oft am Quelltext prüfen, bevor
  der nächste echte Fall sie widerlegt.
- Nach jedem Akismet-Update: Stimmen die Feldnamen noch (`akismet_comment_nonce`,
  `POST_ak_js`, Filter `akismet_request_args`)? Sie sind interne Schnittstellen.


## Antwortet jeder Maschinenpfad mit 200 und eigenem Inhalt?

Aus der robots.txt, die per Catch-all bei WordPress landete, und den noindex-Seiten in der
Sitemap (28.11.2026, `docs/error-catalog.md`).

- `curl -sI https://eduard-andrae.de/robots.txt`, `…/sitemap.xml`, `…/favicon.ico`: jeweils
  200 und kein `location`. Eine 301 auf `blog.eduard-andrae.de` heißt, die Datei fehlt.
- Neue Seite mit `robots: 'noindex'`? Dann in `sitemap.exclude` (nuxt.config.ts) eintragen;
  `server/utils/sitemap-exclude.spec.ts` schlägt sonst an.
- Kein Sitemap-Eintrag darf eine Weiterleitung, eine 404 oder `noindex` liefern. Prüfen:
  alle `<loc>` aus `/sitemap.xml` abrufen, Status, `<meta name="robots">` und Canonical
  vergleichen (Skript-Vorlage in `docs/blog-archiv.md`, Abschnitt Befund).

## Ist jede indexierbare Seite über echte Links erreichbar?

Aus den rund 200 Beiträgen ohne internen Link (28.11.2026, `docs/error-catalog.md`).

- Neue Liste mit „Mehr laden“, Filter oder Tabs? Der Inhalt dahinter braucht zusätzlich
  einen `<a href>`-Weg, sonst sieht ihn nur, wer klickt. Knöpfe zählen nicht.
- Stichprobe: `curl -s https://eduard-andrae.de/blog/archiv | grep -o 'href="/blog/[^"#?]*"' | sort -u | wc -l`
  muss der Zahl der Beiträge plus eins (das Archiv selbst, im Footer) entsprechen.
- Eine beliebige Beitragsseite muss im HTML auf mindestens einen anderen Beitrag und auf
  `/blog/archiv` verlinken (Weiterlesen-Block).

## Enthält die neu gebaute Fassung auch den neuen Inhalt?

Aus dem Kommentar, der nach dem Neuladen wieder verschwand (28.11.2026,
`docs/error-catalog.md`).

- Nach einer Revalidierung nicht nur Status und `x-vercel-cache` prüfen, sondern den Inhalt,
  und zwar in BEIDEN Fassungen:
  `curl -s <seite> | grep -c "<neuer Text>"` und
  `curl -s <seite>/_payload.json | grep -c "<neuer Text>"`. Beide müssen 1 liefern.
- Stimmt `date` minus `age` einer Antwort mit dem Zeitpunkt der Revalidierung überein? Ein
  `date`, das Minuten vor der Revalidierung liegt, heißt: Irgendeine Schicht hat eine alte
  Antwort durchgereicht.
- Welche Caches liegen zwischen Datenquelle und Browser, und kennt die Doku alle? Stand
  28.11.2026: `withWpCache` (Function), Nuxts Payload-Speicher (abgeschaltet), Vercel-ISR
  (Edge), CDN-Header der API-Routen, Browser. Bei jedem Nuxt- oder Nitro-Update im Quelltext
  nach neuen suchen: `grep -rn "useStorage(" node_modules/@nuxt/nitro-server/dist`.
- Zweimal hintereinander prüfen, nicht nur nach einem frischen Deploy: Ein Speicher im
  Arbeitsspeicher der Instanz ist nach dem Deploy leer und zeigt den Fehler erst beim
  zweiten Durchlauf.

## Hält das Ziel einer Weiterleitung, was der Linktext verspricht?

Aus dem Werbung-Link auf `/kooperationen`, der auf `/blog` statt auf die Werbung-Beiträge
führte (29.11.2026, `docs/error-catalog.md`). Ergänzt „Führt jeder Link auf die eigene
WordPress-Domain noch irgendwohin?“: Dort zählt nur, ob er ankommt.

- Für jeden Link, der über eine Weiterleitung läuft (`curl -sI <adresse> | grep -i location`):
  Linktext neben das Ziel legen. Verspricht der Text eine Auswahl („alle Beiträge zu …“,
  „mit Schlagwort …“), muss das Ziel genau diese Auswahl zeigen. Eine allgemeinere Seite ist
  ein Fehler, kein Umweg.
- Steht ein Link in der Doku unter „bewusst belassen“? Dann ist er bekannt und ungelöst.
  Wiedervorlage bei jeder Arbeit an der Zielseite, hier am Archiv.
- Pauschal-Weiterleitungen (`eddy-headless-redirect`, Catch-all-Route) erzeugen nie einen
  Fehler. Eine Weiterleitung auf eine Übersichtsseite ist für jede Adresse mit Filter
  (`/tag/…`, `/category/…`, `/author/…`, `/?s=…`) verdächtig.

## Steht ein Inline-Element dort, wo das Layout eine eigene Zeile erwartet?

Aus dem Archivkopf, in dem Zurück-Link und Kennzeile zusammenklebten (29.11.2026,
`docs/error-catalog.md`).

- Bekommt ein Element `margin-top`, um Abstand zum vorigen zu halten? Dann prüfen, ob beide
  `inline`/`inline-flex`/`inline-block` sind (auch über Utilities wie `kicker`). Wenn ja,
  stehen sie in einer Zeile, und der Abstand greift nicht.
- Utilities mit `inline-flex` in `app/assets/css/main.css` dort, wo sie nicht das erste Kind
  sind: `grep -rn -B3 'class="kicker' app`.
- Neue Seitenköpfe mit Zurück-Link per Screenshot prüfen, nicht nur per HTML.
