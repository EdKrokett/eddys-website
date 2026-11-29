# Fehlerklassen-Gedächtnis

Konkrete Fehler aus dem Projekt als Vorher/Nachher-Beispiele.
Das stärkste Signal für KI-Code-Generierung: „Dieser Code ist falsch, dieser ist richtig."

**Pflicht:** Bei jedem Bugfix einen Eintrag anlegen. Wächst mit jeder Entdeckung.

---

## Template

```
### [Kurzbeschreibung]

| Feld | Inhalt |
|------|--------|
| Klasse | Handwerklich / Schwacher Test / Unvollständig / Fix-Regression |
| Gefunden | YYYY-MM-DD |
| Schwere | Kritisch / Hoch / Mittel |

**FALSCH:**
\`\`\`typescript
// konkreter fehlerhafter Code
\`\`\`

**RICHTIG:**
\`\`\`typescript
// konkreter korrigierter Code
\`\`\`

**WARUM:** Was passiert mit dem falschen Code bei welcher Eingabe.

**→ AUDIT-PERSPEKTIVE:** Welche Frage hätte diesen Fehler VOR dem Codeschreiben aufgedeckt?
(Eintrag in `docs/audit-perspectives.md` anlegen!)
```

---

## Einträge

### `immediate: true`-Watcher liest `useFetch`-Daten, bevor der Fetch aufgelöst ist

| Feld | Inhalt |
|------|--------|
| Klasse | Handwerklich |
| Gefunden | 2026-08-26 |
| Schwere | Mittel |

**FALSCH:**
```typescript
const hasMore = ref(paginated)

watch(data, (posts) => {
  if (paginated && posts.length < limit) hasMore.value = false
}, { immediate: true })
```

**RICHTIG:**
```typescript
const reachedEnd = ref(false)

const hasMore = computed(() =>
  paginated && !reachedEnd.value && data.value.length >= limit,
)
```

**WARUM:** `useFetch` gibt seine Refs sofort zurück, der Setup-Code läuft synchron weiter —
`data.value` ist zu diesem Zeitpunkt noch der Default (`[]`). Serverseitig feuerte der
`immediate`-Watcher also gegen ein leeres Array und setzte `hasMore` auf `false`; der Client
las die Daten direkt aus dem Payload und kam auf `true`. Ergebnis: Server rendert die Liste
ohne „Mehr laden"-Button, der Client erwartet ihn → `Hydration completed but contains
mismatches`, und der Button fehlte im SSR-HTML. Als abgeleiteter Wert (`computed`) kann diese
Divergenz baulich nicht entstehen, weil er erst zum Renderzeitpunkt ausgewertet wird.

**→ AUDIT-PERSPEKTIVE:** „Liest dieser Code `useFetch`-Daten zu einem Zeitpunkt, zu dem sie
noch der Default sein können?"

---

### Whitelist-Middleware für 301-Redirects wird bei jeder neuen Seite falsch

| Feld | Inhalt |
|------|--------|
| Klasse | Unvollständig |
| Gefunden | 2026-08-26 |
| Schwere | Hoch |

**FALSCH:**
```typescript
// server/middleware/legacy-wp-redirect.ts
const KNOWN_PATH_PREFIXES = ['/api', '/blog', '/impressum', '/kooperationen', ...]

const isKnownPath = KNOWN_EXACT_PATHS.has(path)
  || KNOWN_PATH_PREFIXES.some(p => path === p || path.startsWith(`${p}/`))
if (isKnownPath) return
return sendRedirect(event, `https://blog.eduard-andrae.de${event.path}`, 301)
```

**RICHTIG:**
```vue
<!-- app/pages/[...slug].vue — greift nur, wenn der Router nichts gefunden hat -->
<script setup lang="ts">
const route = useRoute()
await navigateTo(`https://blog.eduard-andrae.de${route.fullPath}`, {
  external: true,
  redirectCode: 301,
})
</script>
```

**WARUM:** Die handgepflegte Liste war schon beim Anlegen der ersten neuen Seiten veraltet —
`/ueber-mich`, `/kontakt` und `/datenschutz` fehlten darin und wurden auf WordPress
weitergeleitet (verifiziert: HTTP 301 statt 200). Die Liste ist eine Kopie des Routings,
die zwangsläufig auseinanderläuft. Eine Catch-all-Route hat dieselbe Information aus erster
Hand: Sie wird nur erreicht, wenn keine echte Route gematcht hat, und muss bei neuen Seiten
nie nachgezogen werden. (Fall 4 der Prinzipien in CLAUDE.md: Design ändern statt Regel
nachtragen.)

**→ AUDIT-PERSPEKTIVE:** „Dupliziert diese Liste Wissen, das das Framework schon hat?"

---

### WordPress-Bestandsinhalte enthalten absolute URLs der alten Domain

| Feld | Inhalt |
|------|--------|
| Klasse | Unvollständig |
| Gefunden | 2026-08-26 |
| Schwere | Hoch |

**FALSCH:**
```typescript
content: post.content.rendered,
featuredImage: post._embedded?.['wp:featuredmedia']?.[0]?.source_url,
```

**RICHTIG:**
```typescript
content: rewriteLegacyWpUrls(post.content.rendered),
featuredImage: normalizeImageUrl(post._embedded?.['wp:featuredmedia']?.[0]?.source_url),
```

**WARUM:** Das Umstellen von `WP_HOME`/`WP_SITEURL`/`WP_CONTENT_URL` (Phase B der
Domain-Migration) wirkt nur auf neu gerendertes Markup. In der Datenbank stehen die
Block-Inhalte mit absoluten URLs — Messung: **41 von 50** zuletzt veröffentlichten Beiträgen
enthalten noch `www.eduard-andrae.de`. Solange die alte Domain auf den Blog weiterleitet,
fällt das nicht auf. Nach Phase C zeigt sie auf Vercel — dann wären alle Bilder in den
Beiträgen tot, und `image.domains` in `nuxt.config.ts` (nur `blog.eduard-andrae.de`) hätte
NuxtImg ohnehin blockiert. Der eigentliche Fix gehört in die WP-Datenbank, siehe KD-003.

**→ AUDIT-PERSPEKTIVE:** „Welche Daten wurden VOR der Umstellung erzeugt und tragen den alten
Zustand noch in sich?"

---

### Scoped-Style überschreibt Tailwind-Utility gleicher Spezifität

| Feld | Inhalt |
|------|--------|
| Klasse | Handwerklich |
| Gefunden | 2026-08-26 |
| Schwere | Niedrig |

**FALSCH:**
```vue
<button class="burger lg:hidden">…</button>

<style scoped>
.burger { display: grid; }
</style>
```

**RICHTIG:**
```vue
<button class="burger">…</button>

<style scoped>
.burger { display: grid; }
@media (min-width: 1024px) { .burger { display: none; } }
</style>
```

**WARUM:** `.burger` und `.lg\:hidden` haben dieselbe Spezifität (eine Klasse). Scoped Styles
werden nach den Tailwind-Utilities eingebunden, also gewinnt `display: grid` — das
Mobile-Menü-Icon war auf dem Desktop dauerhaft sichtbar, neben der bereits eingeblendeten
Desktop-Navigation. Sobald eine Scoped-Regel dieselbe Property setzt wie eine Utility-Klasse,
darf man die Utility nicht mehr zum Umschalten benutzen.

**→ AUDIT-PERSPEKTIVE:** „Setzt eine Scoped-Regel dieselbe CSS-Property wie eine
Tailwind-Utility am selben Element?"

---

### Relativer Import nach `shared/` bricht den Produktions-Build

| Feld | Inhalt |
|------|--------|
| Klasse | Handwerklich |
| Gefunden | 2026-10-19 (Pre-Push-Hook, nie live) |
| Schwere | Niedrig (vom Hook abgefangen) |

**FALSCH:**
```ts
// app/utils/embed-consent.ts
import { decodeHtmlEntities } from '../../shared/utils/html-entities'
```

**RICHTIG:**
```ts
import { decodeHtmlEntities } from '#shared/utils/html-entities'
// vitest.config.ts: resolve.alias['#shared'] → ./shared
```

**WARUM:** Der relative Pfad stimmt nur, solange die Datei an ihrem Ort im Quellbaum
ausgeführt wird. Vitest und der Dev-Server tun das, alle Tests waren grün und die Seite
lief. Beim Produktions-Build bündelt Vite den App-Code nach `.nuxt/dist/server/_nuxt/`,
der Pfad zeigt von dort ins Leere: `Could not resolve "../shared/utils/html-entities.ts"`.
Der übrige Code importiert aus `shared/utils` gar nicht ausdrücklich, er nutzt Nuxts
Auto-Import. Den kennt Vitest nicht, deshalb jetzt der Alias in `vitest.config.ts`.

**→ AUDIT-PERSPEKTIVE:** „Läuft ein neuer Import auch im Produktions-Build, oder nur im
Dev-Server und in Vitest?"

---

### `height: auto` auf iframes: Videos aus dem alten Editor nur 150px hoch

| Feld | Inhalt |
|------|--------|
| Klasse | Handwerklich |
| Gefunden | 2026-10-19 (Eddy, BITburger-Beitrag) |
| Schwere | Mittel (63 Videos in ~50 Beiträgen) |

**FALSCH:**
```css
.wp-content img,
.wp-content iframe {
  max-width: 100%;
  height: auto;
}
```

**RICHTIG:**
```css
.wp-content img { max-width: 100%; height: auto; }
.wp-content iframe { max-width: 100%; }

.wp-content iframe[src*='youtube.com/'],
.wp-content iframe[src*='youtube-nocookie.com/'],
.wp-content iframe[src*='player.vimeo.com/'] {
  width: 100%;
  height: auto;
  aspect-ratio: 16 / 9;
}
```

**WARUM:** `height: auto` ist bei Bildern richtig, weil ein Bild eine eigene Proportion
mitbringt. Ein iframe hat keine. `auto` überschreibt das `height="315"`-Attribut und fällt
auf die Browser-Standardhöhe von 150px zurück, die Breite bleibt bei 560. Für Videos aus
dem Gutenberg-Editor fiel das nicht auf: Die stecken in `.wp-block-embed` und haben dafür
eine eigene `aspect-ratio`-Regel. Die Videos aus dem klassischen Editor sind nackte
`<iframe>` in einem `<p>`, und das ist im Blog die Mehrheit (63 gegen 9, gezählt über alle
Beiträge per REST-API). Karten und andere Einbettungen (GPSies, Facebook) behalten jetzt
ihre Attributhöhe.

**→ AUDIT-PERSPEKTIVE:** „Gilt eine Regel für Bilder auch für Elemente, die keine eigene
Proportion haben?" und „Deckt eine Regel für Gutenberg-Blöcke auch den Altbestand aus dem
klassischen Editor ab?"

---

### Scoped-Klasse der Seite trifft das Wurzelelement einer Kind-Komponente

| Feld | Inhalt |
|------|--------|
| Klasse | Handwerklich |
| Gefunden | 2026-10-19 |
| Schwere | Niedrig (sichtbar, live auf /1apreis) |

**FALSCH:**
```vue
<!-- SectionHead.vue -->
<header class="head">…</header>

<!-- 1apreis.vue -->
<section class="head">…Seitenkopf…</section>
<SectionHead kicker="Die Geschichte" title="Was hier einmal stand" />

<style scoped>
.head { padding: …; background: …, var(--color-graphite-950); border-bottom: …; }
</style>
```

**RICHTIG:**
```vue
<!-- SectionHead.vue -->
<header class="section-head">…</header>
```

**WARUM:** Vue gibt dem Wurzelelement einer Kind-Komponente zusätzlich das Scope-Attribut
der Elternkomponente, damit die Eltern das Layout ihres Kindes setzen können. Ein scoped
`.head` der Seite wird zu `.head[data-v-seite]` und passt damit auch auf
`<header class="head" data-v-kind data-v-seite>` von SectionHead. Auf `/1apreis` stand
dadurch jeder Sektionskopf in einem dunklen Kasten mit Messingschimmer. Kindelemente
innerhalb der Komponente sind nicht betroffen, nur die Wurzel.

Aufgefallen beim Bau von `/kooperationen`, das dasselbe Muster (Seitenkopf `.head` plus
SectionHead) übernommen hatte. Behoben an der Ursache: Die Komponente benutzt jetzt einen
Klassennamen, den keine Seite für sich verwendet. Ein weiterer Hinweis „nenn deinen
Seitenkopf nicht `.head`“ wäre die dritte Regel für denselben Fehler gewesen.

**→ AUDIT-PERSPEKTIVE:** „Trägt das Wurzelelement einer gemeinsam genutzten Komponente
einen Klassennamen, den auch eine Seite für sich benutzt?"

---

### Fremdes HTML ohne das CSS gerendert, das es voraussetzt

| Feld | Inhalt |
|------|--------|
| Klasse | Unvollständig |
| Gefunden | 2026-08-26 |
| Schwere | Mittel |

**FALSCH:** `.wp-content` definierte Regeln für `p`, `h2`, `a`, `img`, `ul` — aber keine für
die Layout-Klassen der Gutenberg-Blöcke (`wp-block-gallery`, `is-layout-flex`,
`has-nested-images`).

**RICHTIG:**
```css
.wp-content .wp-block-gallery.has-nested-images {
  display: flex; flex-wrap: wrap; gap: 0.75rem;
}
.wp-content .wp-block-gallery.has-nested-images > figure { flex: 1 1 12rem; min-width: 0; }
.wp-content .wp-block-gallery.has-nested-images > figure > img { width: 100%; max-width: none; }
```

**WARUM:** WordPress liefert nur die Klassennamen aus, das zugehörige Block-CSS kommt im
Theme — das hier niemand lädt. Eine dreiteilige Galerie kollabierte dadurch auf die
Thumbnail-Breite aus dem `width`-Attribut (real: 69px), während der Beitragstext auf „Bild
links / Mitte / rechts" verwies. Verifiziert nach dem Fix: 3 Bilder à 227px nebeneinander.

**→ AUDIT-PERSPEKTIVE:** „Welche CSS-Klassen liefert die Fremdquelle mit, für die wir keine
Regeln haben?"

---

### Akzentfarbe verfehlte die Kontrast-Mindestanforderung

| Feld | Inhalt |
|------|--------|
| Klasse | Handwerklich |
| Gefunden | 2026-08-26 |
| Schwere | Mittel |

**FALSCH:**
```css
--color-swiss-500: #c8102e;   /* auf Grafit #131418 nur 3,13:1 */

.cta--primary {
  background: var(--color-swiss-500);
  color: #fff;               /* weiß auf diesem Rot: 3,04:1 */
}
```

**RICHTIG:**
```css
--color-accent-500: #21a4a3;  /* auf Grafit 6,05:1 */
--color-accent-300: #58c5bb;  /* 8,87:1 — für Text und Kleinteiliges */

.cta--primary {
  background: var(--color-accent-500);
  color: var(--color-graphite-950);  /* dunkel auf Teal: 6,30:1 */
}
```

**WARUM:** Die Akzentfarbe wurde nach Gefühl gewählt und nie nachgemessen. WCAG AA verlangt
4,5:1 für Fließtext; das Rot erreichte auf der dunklen Grundfläche nur 3,13:1 und wurde
trotzdem für Meta-Zeilen, Kategorie-Labels und Zeitangaben verwendet — also durchgehend für
kleine Schrift. Der zweite Fehler war die naheliegende weiße Beschriftung auf der Akzentfläche
(3,04:1); auf einer mittelhellen Farbe gehört dunkle Schrift, nicht helle.

Der Wechsel auf Eddys trusted-blogs-Teal war als reine Geschmacksfrage angefragt und hat
nebenbei ein echtes Lesbarkeitsproblem behoben — aufgefallen ist es erst, weil vor dem
Einsetzen der neuen Farbe gerechnet statt geschätzt wurde.

**→ AUDIT-PERSPEKTIVE:** „Ist der Kontrast jeder Farbkombination nachgerechnet — besonders für
kleine Schrift und für Text auf farbigen Flächen?"

---

### Scroll-Animation startet bei `opacity: 0` und macht die Druckansicht leer

| Feld | Inhalt |
|------|--------|
| Klasse | Unvollständig |
| Gefunden | 2026-08-26 |
| Schwere | Mittel |

**FALSCH:**
```css
@utility reveal {
  @supports (animation-timeline: view()) {
    @media (prefers-reduced-motion: no-preference) {
      animation: reveal linear both;   /* startet bei opacity: 0 */
      animation-timeline: view();
    }
  }
}
```

**RICHTIG:**
```css
@utility reveal {
  @supports (animation-timeline: view()) {
    @media screen and (prefers-reduced-motion: no-preference) { /* screen! */
      animation: reveal linear both;
      animation-timeline: view();
    }
  }
}

@media print {
  * { animation: none !important; opacity: 1 !important; }
}
```

**WARUM:** Scroll-gebundene Einblendungen setzen Inhalte vor dem Eintreten auf `opacity: 0`.
Beim Drucken wird nicht gescrollt — ohne `screen` in der Media Query und ohne
`@media print`-Reset kommen leere Seiten aus dem Drucker. Ausgerechnet der Lebenslauf ist die
Seite, die jemand ausdrucken will, das ist also kein theoretischer Fall.

Nebenbefund für die eigene Prüfung: Vollseiten-Screenshots zeigen aus demselben Grund alles
unterhalb des Falzes unsichtbar. Das Prüfskript muss erst durch die Seite scrollen und
danach verifizieren, dass keine `.reveal`-Sektion unter `opacity: 0.99` bleibt — sonst hält
man einen echten Fehler für ein Artefakt oder umgekehrt.

**→ AUDIT-PERSPEKTIVE:** „Was passiert mit diesem Effekt, wenn nicht gescrollt werden kann?"

---

### `transform-origin: center` dreht SVG um den falschen Punkt

| Feld | Inhalt |
|------|--------|
| Klasse | Handwerklich |
| Gefunden | 2026-08-26 |
| Schwere | Mittel |

**FALSCH:**
```css
/* viewBox="-110 -110 220 220" — Mittelpunkt liegt bei den Nutzerkoordinaten 0 0 */
.hand--second {
  transform-box: view-box;
  transform-origin: center;      /* löst auf zu: 110px 110px */
  animation: clock-sweep 60s linear infinite;
}
```

**RICHTIG:**
```css
.hand--second {
  transform-box: view-box;
  transform-origin: 0 0;         /* der tatsächliche Mittelpunkt dieser viewBox */
  animation: clock-sweep 60s linear infinite;
}
```

**WARUM:** `center` entspricht `50% 50%`. Die Prozentwerte werden gegen die **Größe**
der viewBox gerechnet (220 → 110px), das Ergebnis aber im **Nutzerkoordinatensystem**
angewendet. Bei einer auf `0 0` zentrierten viewBox ist (110, 110) nicht die Mitte,
sondern der Rand unten rechts — der Sekundenzeiger drehte um einen Punkt am
Zifferblattrand und flog aus dem Bild.

Der Fehler ist besonders tückisch, weil er im Ruhezustand unsichtbar ist: Das erste
Bild sieht korrekt aus, die Abweichung zeigt sich erst im Lauf der Animation. Er fiel
auch bei mehreren Screenshots nicht auf und wurde erst durch eine Messung sichtbar:
Bounding-Box-Mittelpunkt des Zeigers über die Zeit protokollieren und gegen den
gemessenen Zifferblattmittelpunkt halten. Wandert er, stimmt der Drehpunkt nicht.

**→ AUDIT-PERSPEKTIVE:** „Ist bei einer Rotation der Drehpunkt gemessen — oder nur
das Standbild betrachtet worden?"

---

### In-Memory-Cache als einzige Schicht vor einem langsamen Fremd-Origin (Serverless)

| Feld | Inhalt |
|------|--------|
| Klasse | Unvollständig |
| Gefunden | 2026-08-27 |
| Schwere | Hoch |

**FALSCH:**
```ts
// wpCache.ts: Modul-globale Map + Best-Effort-storage, sonst nichts davor.
// nuxt.config.ts hat keine routeRules → Vercel liefert
// `cache-control: public, max-age=0, must-revalidate`, x-vercel-cache: MISS.
const memoryCache = new Map<string, CacheEntry<unknown>>()
```

**RICHTIG:**
```ts
// nuxt.config.ts — CDN-Schicht VOR die Function legen:
routeRules: {
  '/api/blog': {
    headers: {
      'cache-control': 'public, max-age=0, s-maxage=1800, stale-while-revalidate=86400',
    },
  },
},
```

**WARUM:** Der Modul-globale Cache lebt nur so lange wie die Function-Instanz. Auf
Vercel Serverless heißt das: nach jedem Cold Start und in jeder neu hochgefahrenen
Parallel-Instanz ist er leer. Gemessen an `/api/blog?limit=24`: **1,6–3,0 s kalt gegen
0,17 s warm.** Genau diese Spanne fiel als „manchmal fünf Sekunden" auf — der Cache
funktionierte, er war nur zu oft leer.

Verschärfend kam dazu, dass die Function in **iad1 (US-Ost)** lief, während WordPress
bei IONOS in Deutschland steht (`x-vercel-id: fra1::iad1::…`) — jeder Cache-Miss ging
zweimal über den Atlantik.

Der Fehler war messtechnisch tückisch: Ein naiver Cache-Buster (`?_cb=…`) trifft **nicht**
den kalten Pfad, weil der Cache-Key in `withWpCache` nur aus `limit` und `page` gebaut
wird — der Zusatzparameter wird ignoriert und die Messung liefert fälschlich Warm-Werte.
Erst je ein bis dahin unbenutzter `limit`-Wert (23, 22, 21 …) erzeugt echte Cache-Misses.

Die naheliegende Referenz führte ebenfalls in die Irre: Auf trusted-blogs ist dieselbe
Cache-Implementierung schnell — aber nur, weil dort ein langlebiger Node-Prozess im
Container läuft (`frontend/Dockerfile`), dessen Modul-Cache tagelang warm bleibt.
Das Muster ist nicht portierbar; auf Serverless braucht es eine Schicht, die die
Instanz überlebt.

**→ AUDIT-PERSPEKTIVE:** „Überlebt diese Cache-Schicht den Prozess, der sie hält — und
ist der kalte Pfad wirklich kalt gemessen worden?"

---

### `image.screens` als stiller Aufrunder: Kachel lädt 2,7-fach zu groß

| Feld | Inhalt |
|------|--------|
| Klasse | Handwerklich |
| Gefunden | 2026-08-27 |
| Schwere | Mittel |

**FALSCH:**
```vue
<!-- image.screens war nicht gesetzt, Default beginnt bei 640 -->
<NuxtImg :src="img" width="240" densities="1x 2x" format="webp" quality="55" />
<!-- erzeugt: w=640 1x, w=640 2x  →  dieselbe 26-KB-Datei zweimal im srcset -->
```

**RICHTIG:**
```ts
// nuxt.config.ts — kleine Breiten überhaupt erst erlauben
image: {
  screens: { tile: 240, tileDesktop: 320, tile2x: 480, sm: 640, md: 768, lg: 1024, xl: 1280, '2xl': 1536 },
}
```
```vue
<!-- Breite aus der gemessenen Kachelgeometrie, eine Dichte statt zweier Kandidaten -->
<NuxtImg :src="img" :width="tileImageWidth" densities="1x" format="webp" quality="55" />
```

**WARUM:** Auf Vercel ist `image.screens` nicht nur ein Breakpoint-Alias, sondern die
Liste der **erlaubten** Bildbreiten — @nuxt/image schreibt sie als `images.sizes` in
die Build-Config. Der Provider rundet jede angeforderte Breite auf den nächsten
Eintrag **auf**; alles andere quittiert Vercel mit 400
(`INVALID_IMAGE_OPTIMIZE_REQUEST`). Der Default beginnt bei 640, die Kachel war 240px
breit: 1x (240) und 2x (480) landeten beide auf 640, also 26 KB statt 4 KB — und die
zweite Dichte war komplett wirkungslos, weil sie auf dieselbe Datei zeigte.

Tückisch ist, dass nichts fehlschlägt: Die Bilder erscheinen, sehen gut aus, und im
Template steht `width="240"` — die Aufrundung passiert unsichtbar im Provider. Lokal
ist sie auch nicht reproduzierbar, weil dort IPX läuft und jede Breite exakt bedient.
Sichtbar wird sie erst am `srcset` der Live-Seite oder über
`naturalWidth` vs. `getBoundingClientRect().width` im Browser.

**→ AUDIT-PERSPEKTIVE:** „Stimmt die tatsächlich geladene Bildbreite mit der
Anzeigegröße überein — auf der Live-Plattform gemessen, nicht lokal?"

---

### Drift-Schleife mit weniger einzigartigen Bildern als sichtbaren Kacheln

| Feld | Inhalt |
|------|--------|
| Klasse | Unvollständig |
| Gefunden | 2026-08-27 |
| Schwere | Mittel |

**FALSCH:**
```ts
// 6 Spalten, 4 Bilder je Spalte — die Spalte wird für die Endlosschleife verdoppelt
const MIN_IMAGES_PER_COLUMN = 4
const imgs = wallImages.value.slice(0, columnCount * MIN_IMAGES_PER_COLUMN)
// Template: v-for="img in [...col, ...col]"
```

**RICHTIG:**
```ts
// Bedarf aus der Kachelgeometrie ableiten statt raten
const imagesPerColumn = computed(() => {
  const heroHeight = Math.min(viewportHeight.value * HERO_VH_FACTOR, HERO_MAX_HEIGHT)
  const wallHeight = heroHeight * WALL_VERTICAL_OVERHANG
  const tileHeight = tileCssWidth.value / TILE_ASPECT
  const visibleTiles = wallHeight / (tileHeight + WALL_GAP)
  return Math.max(MIN_IMAGES_PER_COLUMN, Math.ceil(visibleTiles * TILE_REPEAT_HEADROOM))
})
```

**WARUM:** Wird eine Spalte per `[...col, ...col]` für die Endlosschleife verdoppelt,
muss sie mehr einzigartige Bilder enthalten, als gleichzeitig ins Sichtfenster passen —
sonst steht dasselbe Foto zweimal auf einem Screen. Gemessen: 4,24 sichtbare Kacheln
bei 4 einzigartigen (1440px), auf dem Handy sogar 7,1 bei 4.

Zwei feste Werte für „Mobile" und „Desktop" lösen das nicht, weil der Bedarf
gegenläufig zur Kachelgröße ist: Je kleiner die Kachel, desto MEHR Bilder braucht die
Spalte. Ein 360px-Handy braucht 10 pro Spalte, ein 1920px-Desktop nur 4. Die Intuition
„kleiner Screen = weniger Bilder" führt hier in die falsche Richtung.

trusted-blogs hatte denselben Fehler (dort Issue #45) und löste ihn über einen
höheren Festwert (8). Der rechnet auf Tablets unnötig viel Transfer mit — die
abgeleitete Variante trifft jeden Viewport.

**→ AUDIT-PERSPEKTIVE:** „Bei einer verdoppelten Endlosschleife: Passen mehr Elemente
ins Sichtfenster, als es einzigartige gibt?"

---

### Suche und Kategorie filtern nur, was zufällig schon geladen war

| Feld | Inhalt |
|------|--------|
| Klasse | Unvollständig |
| Gefunden | 2026-08-30 |
| Schwere | Hoch |

**FALSCH:**
```ts
// useBlog.ts — `allPosts` sind die 30 Beiträge der ersten Seite
const filteredPosts = computed(() =>
  filterPosts(allPosts.value, searchQuery.value, activeCategory.value),
)
```

**RICHTIG:**
```ts
// Den Suchbegriff an WordPress durchreichen (server/api/blog.get.ts) und das
// Ergebnis NICHT noch einmal clientseitig nach Text filtern.
const searchParam = search ? `&search=${encodeURIComponent(search)}` : ''
```

**WARUM:** Die Liste hielt 30 von 242 Beiträgen. Der Filter sah also 12 % des Archivs
und meldete für alles andere „keine Treffer" — eine Suche, die nicht sagt, dass sie
nur einen Ausschnitt kennt, ist schlimmer als keine. Aufgefallen an einem Beitrag von
2010, den WordPress sofort findet.

Dieselbe Klasse traf zwei weitere Stellen, die zuerst übersehen wurden:

- Die **Kategorie-Chips**. „Wandern" zeigte 2 Beiträge, das Archiv enthält 5.
  Deshalb geht auch die Kategorie als `categories=<ID>` an WordPress — beide Filter
  teilen sich EINE Anfrage und einen Zustand (`blogFilterKey`). Getrennt gebaut hätte
  eine der beiden Dimensionen wieder clientseitig nachfiltern müssen.
- Die Liste der **angezeigten** Chips (`availableCategories`) blendete Kategorien aus,
  zu denen die geladenen 30 Beiträge nichts hatten. Ein Chip wäre also verschwunden,
  obwohl das Archiv Beiträge dazu enthält. Jetzt werden alle kuratierten Kategorien
  gezeigt.

Drei Details, an denen die Umstellung sonst scheitert:

1. **Nicht doppelt filtern.** WordPress durchsucht auch den Volltext. Von den vier
   Treffern für „nasenspray" haben drei das Wort weder im Titel noch im Anriss — ein
   zweiter Filter über `title`/`excerpt` warf genau die wieder raus und stellte den
   Bug still wieder her. Deshalb `pickVisiblePosts()` mit eigenem Test.
2. **Auch das Kategorie-Ergebnis nicht nachfiltern.** Der Server hat bereits gefiltert;
   ein zweiter Durchlauf über `post.categories` verwürfe alles, sobald `_embedded`
   einmal fehlt. `pickVisiblePosts()` gibt das Serverergebnis deshalb unverändert
   zurück, sobald sein Filter-Schlüssel zum aktuellen passt.
3. **Nur im Client filtern.** `/blog` liegt per ISR am Edge, alle Query-Varianten
   teilen sich einen Eintrag (siehe performance.md, Schicht 4). Serverseitig gerendert
   bekäme der nächste Besucher das Suchergebnis des vorigen.

Kosten: eine zusätzliche Anfrage je Filterwechsel, beim Tippen 300 ms entprellt, beim
Kategorie-Klick sofort. Kalt 1,58 s, warm 0,004 s — und am CDN gecacht, weil `s-maxage`
auf `/api/blog` die volle URL inklusive `?search=`/`?category=` schlüsselt.

**→ AUDIT-PERSPEKTIVE:** „Kennt der Filter die Grundgesamtheit, über die er urteilt —
oder nur den nachgeladenen Ausschnitt?"

---

### Externer Wert im Cache-Key erzeugt Verzeichnisse

| Feld | Inhalt |
|------|--------|
| Klasse | Still fehlgeschlagen |
| Gefunden | 2026-08-30 |
| Schwere | Mittel |

**FALSCH:**
```ts
withWpCache(`all-posts:${limit}:${page}:${search}`, 'blog-list', …)
// → ENOTDIR: not a directory, open '.data/kv/…/all-posts/30/1/nasenspray'
```


**RICHTIG:**
```ts
// Fester Platz, feste Länge, dateisystemsichere Zeichen
const searchToken = search
  ? createHash('sha256').update(search).digest('hex').slice(0, 16)
  : 'all'
withWpCache(`all-posts:${searchToken}:${limit}:${page}`, 'blog-list', …)
```

**WARUM:** unstorage bildet `:` im Key auf Verzeichnisebenen ab. `all-posts/30/1`
existierte bereits als **Datei** — der neue Eintrag hätte daraus einen Ordner machen
müssen. Der Schreibfehler wird in `wpCache.ts` bewusst nur geloggt, also blieb die
Seite funktionsfähig und die Storage-Schicht fiel lautlos aus. Ein `/` im Suchbegriff
hätte zusätzlich beliebige Unterordner angelegt.

Zwei Regeln daraus: Ein variables Segment gehört an eine **feste Position** im Key
(sonst kollidiert Tiefe mit Tiefe), und ein externer Wert gehört **kodiert oder
gehasht** (sonst bestimmt der Besucher die Pfadstruktur). Der Key trägt inzwischen vier
variable Stellen (`all-posts:<such-hash>:<kategorie-id>:<limit>:<seite>`) — alle mit
einem `all`-Platzhalter, damit die Tiefe konstant bleibt, auch wenn nichts gesetzt ist.
Der Kategorie-Slug geht dabei nie roh in den Key: gespeichert wird die aufgelöste ID
aus einer festen Liste.

Analogie-Suche ergab denselben Fehler in `server/utils/wp-post.ts`: dort ging der Slug
aus der URL roh als Key durch — `/blog/a:b` hätte `blog-post/a/b` angelegt. Dort jetzt
`encodeURIComponent(slug)`.

**→ AUDIT-PERSPEKTIVE:** „Geht ein Wert von außen in einen Cache-Key, Dateinamen oder
Storage-Pfad — und kann er dort die Struktur verändern statt nur zu benennen?"


### Kuratierte Spiegelliste einer Fremdsystem-Taxonomie driftet still

**Symptom:** Ein in WordPress neu angelegter Beitrag erschien auf `/blog` in der Liste,
aber die zugehörige Kategorie „Reisen" bekam keinen Filter-Chip. Kein Fehler, kein Log,
keine leere Trefferliste — der Chip war schlicht nicht da (09.09.2026).

**FALSCH:**
```ts
// Kommentar behauptet Vollständigkeit, die Liste hält sie nicht
// "der Blog hat insgesamt vier Kategorien, keine davon verschachtelt"
export const BLOG_CATEGORIES: readonly BlogCategory[] = [
  { slug: 'laufen', label: 'Laufen', id: 1 },
  { slug: 'wandern', label: 'Wandern', id: 153 },
  { slug: 'bloggen', label: 'Bloggen', id: 94 },
] as const
```

**RICHTIG:**
```ts
// `werbung` (ID 223) gehört nicht in die Leiste: gekennzeichnete Kooperationen sind
// keine Rubrik, nach der jemand filtern will. Die Liste ist kuratiert, nicht
// vollständig — wer eine Kategorie ergänzt, ergänzt sie HIER, sonst bleibt sie auf
// `/blog` unsichtbar, auch wenn WordPress sie längst kennt.
export const BLOG_CATEGORIES: readonly BlogCategory[] = [
  { slug: 'laufen', label: 'Laufen', id: 1 },
  { slug: 'wandern', label: 'Wandern', id: 153 },
  { slug: 'reisen', label: 'Reisen', id: 224 },
  { slug: 'bloggen', label: 'Bloggen', id: 94 },
] as const
```

**WARUM:** Die feste Liste ist als Performance-Entscheidung richtig und bleibt (siehe
`performance.md`). Der Fehler lag nicht in der Technik, sondern im Kommentar: Er las sich
wie eine Bestandsaufnahme („der Blog hat vier Kategorien") statt wie eine Pflege-Anweisung.
Wer die Datei später öffnete, sah eine Liste, die vollständig zu sein behauptete, und
hatte keinen Anlass, sie zu ergänzen. Die Auslassung von `werbung` war dokumentiert
nirgends — sie sah aus wie ein Versehen und machte damit auch die anderen Einträge
unglaubwürdig.

Das ist die allgemeine Form: **Jede im Code gepflegte Kopie einer Taxonomie aus einem
Fremdsystem driftet**, weil die Änderung im Fremdsystem stattfindet und der Code davon
nichts erfährt. Ein Test kann das nicht auffangen, denn er kennt dieselbe Kopie. Was hilft,
ist ein Kommentar, der die Liste als kuratiert kennzeichnet, jede Auslassung begründet und
die Pflegestelle benennt — plus ein Test, der die bewusste Auslassung festhält, damit sie
sich von einem Tippfehler unterscheidet.

Analogie-Suche: `app/utils/site.ts` verweist auf dieselbe Liste, führt aber keine eigene
Kopie. Keine weitere Spiegelliste einer WordPress-Taxonomie im Repo gefunden.

**→ AUDIT-PERSPEKTIVE:** „Pflegt der Code eine Liste, deren Wahrheit in einem Fremdsystem
liegt — und sagt der Kommentar, dass sie kuratiert ist, warum etwas fehlt und wo man
ergänzt?"

### Provider-Default für Cache-TTL trifft auf eine Quelle ohne `Cache-Control`

| Feld | Inhalt |
|------|--------|
| Klasse | Handwerklich |
| Gefunden | 2026-09-11 |
| Schwere | Hoch |

**FALSCH:**
```typescript
image: {
  domains: ['blog.eduard-andrae.de'],
  // minimumCacheTTL nicht gesetzt → @nuxt/image nimmt 60 * 5 = 300 Sekunden
  screens: { /* ... */ },
}
```

**RICHTIG:**
```typescript
image: {
  domains: ['blog.eduard-andrae.de'],
  vercel: {
    // 31 Tage; der Default von 300 s ist für eine Quelle ohne Cache-Control ein Leck
    minimumCacheTTL: 60 * 60 * 24 * 31,
  },
  screens: { /* ... */ },
}
```

**WARUM:** Vercel bestimmt die Cache-Dauer entfernter Bilder als `max(Cache-Control des
Quellservers, minimumCacheTTL)` und rechnet MISS **und STALE** je als Transformation ab.
WordPress schickt auf `/wp-content/uploads/` keinen `Cache-Control`-Header, also blieb der
Provider-Default von 300 Sekunden stehen: Jedes Beitragsbild wurde alle fünf Minuten neu
transformiert. Bei 5.000 Transformationen im Monat (Hobby) war das Kontingent nach zwei
Wochen zu 75 % verbraucht, ohne dass sich an Inhalt oder Traffic etwas geändert hatte.
Der Fehler war unsichtbar, weil nichts kaputtging: Die Bilder wurden ja korrekt
ausgeliefert, nur eben immer wieder neu erzeugt. Sichtbar geworden wäre er erst bei 100 %,
und dann als Alt-Text statt Bild.

Zwei Eigenschaften machen diese Klasse gefährlich: Der Default steht in `node_modules`,
nicht im Projekt, und er ist nur in Kombination mit einer *fremden* Eigenschaft falsch
(dem fehlenden Header der Quelle). Keine der beiden Seiten ist für sich genommen auffällig.

**→ AUDIT-PERSPEKTIVE:** „Verbrauchsmodelle" in `docs/audit-perspectives.md`.

---

## Ein Grid-Item schrumpft nicht unter seinen Inhalt

**Gefunden:** 12.09.2026, beim Bau von `/werkbank`.

**FALSCH:**
```css
.section__body {
  display: grid;
  gap: 2rem;
}

/* Kind: bewusst breiter als die Spalte, mit eigenem Scroll-Container */
.table-scroll { overflow-x: auto; }
.scenarios { min-width: 34rem; }
```

**RICHTIG:**
```css
.section__body {
  display: grid;
  gap: 2rem;
}

/* Ohne diese Zeile wächst das Grid-Item mit seinem Inhalt statt zu scrollen. */
.section__body > * {
  min-width: 0;
}
```

**WARUM:** Grid- und Flex-Items haben `min-width: auto`, nicht `0`. Sie schrumpfen deshalb
nie unter die Mindestbreite ihres Inhalts. Ein Kind mit `overflow-x: auto` und einem
`min-width: 34rem` breiten Inhalt löst dadurch **kein** Scrollen aus: Stattdessen wächst
das Grid-Item selbst auf 34rem, die Spalte wird breiter als der Viewport, und die ganze
Seite bekommt eine waagerechte Bildlaufleiste. Der `overflow-x: auto`-Container greift nie,
weil er nie zu schmal für seinen Inhalt wird.

Die Klasse ist heimtückisch, weil die Lösung (`overflow-x: auto`) an der richtigen Stelle
steht und trotzdem wirkungslos ist. Sichtbar wird der Fehler nur unterhalb der Breite, bei
der der Inhalt noch passt — auf dem Entwicklungsrechner also meistens gar nicht.

**Prüfen statt vermuten:** Ein Screenshot taugt hier nicht als Beweis. Chrome im alten
Headless-Modus und Playwright mit `fullPage: true` erzeugen beide Bilder, die wie ein
Überlauf aussehen, obwohl keiner vorliegt. Verlässlich ist nur die Messung im echten
Viewport:

```js
document.documentElement.scrollWidth > document.documentElement.clientWidth
```

**→ AUDIT-PERSPEKTIVE:** „Schrumpfverhalten" in `docs/audit-perspectives.md`.

---

## Text läuft aus der SVG-viewBox, ohne überzulaufen

**Gefunden:** 12.09.2026, in `app/components/WerkbankChain.vue`.

**FALSCH:**
```js
const branchX = routerX + STEP_X
// Labels beginnen bei branchX + 20 und laufen nach rechts
const viewBoxWidth = branchX + 76
```

**RICHTIG:**
```js
/** Längstes Label ist „Pinterest": 9 Zeichen Mono auf 12px mit Sperrung, rund 70px. */
const LABEL_SPACE = 110
const viewBoxWidth = branchX + LABEL_SPACE
```

**WARUM:** Eine viewBox ist ein Beschnitt, kein Container. Zu knapp bemessen schneidet sie
Inhalt ab, statt ihn überlaufen zu lassen — es gibt keine Bildlaufleiste, keine Warnung im
Build, keinen Lint-Fehler. Auf der Seite stand deshalb „LinkedI", „Faceboo" und „Pintere",
und zwar so selbstverständlich, dass es beim Überfliegen als Absicht durchgeht.

Der eigentliche Fehler war, die Breite eines Textes zu schätzen, statt Platz für den
längsten möglichen Fall einzuplanen. Bei SVG-Text gibt es keine Layout-Rückmeldung: Der
Browser misst nichts nach, was man selbst nicht gerechnet hat.

**→ AUDIT-PERSPEKTIVE:** „Beschnitt statt Überlauf" in `docs/audit-perspectives.md`.

## Ein Cache im SSR-Pfad macht On-Demand-Revalidierung wirkungslos

**Gefunden:** 16.09.2026, beim Bau des WordPress-Kommentar-Webhooks.

**FALSCH:**
```ts
// wpCache.ts
'blog-comments': 900,

// revalidate-comments.post.ts (angedacht)
memoryCache.delete(`wp-cache:data:blog-comments:${postId}`)
await fetch(`${base}/blog/${slug}`, { headers: { 'x-prerender-revalidate': token } })
```

**RICHTIG:**
```ts
// wpCache.ts — kein Eintrag für Kommentare, Begründung im Kommentar daneben.
const CACHE_TTLS: Record<string, number> = {
  'blog-list': 1800,
  'blog-post': 3600,
}
```

**WARUM:** Zwei Fehler in einem, und der zweite ist der teurere.

Erstens ist `memoryCache` modul-global, lebt also pro Function-Instanz. Der Handler löscht
in der Instanz, die den Webhook bearbeitet; den anschließenden Seiten-Render kann eine
andere Instanz übernehmen und ihren eigenen, noch gefüllten Cache benutzen. Ein `delete`
sieht nach Invalidierung aus, ist aber nur eine Wette auf Instanz-Identität. Der
`storage`-Mount taugt nicht als geteilte Schicht, weil das Vercel-Filesystem read-only ist.

Zweitens ist die Folge nicht „ein bisschen veraltet", sondern das Gegenteil des
Gewünschten: Der Revalidate-Render baut die Seite mit den alten Daten neu, und diese
falsche Fassung liegt danach wieder eine volle ISR-Periode als *frisch* am Edge. Der
Webhook hätte den falschen Stand für eine weitere Stunde zementiert, statt ihn zu beheben —
und dabei Erfolg gemeldet.

Die Verlockung war, den Cache „mitzunehmen, schadet ja nicht". Er schadete genau dort, wo
er unsichtbar war: nicht im Normalbetrieb, sondern im Reparaturpfad.

**→ AUDIT-PERSPEKTIVE:** „Was steht zwischen Auslöser und Ergebnis?" in
`docs/audit-perspectives.md`.

## Die Seite revalidiert, die Payload-Datei bleibt alt

**Gefunden:** 16.09.2026, beim Erweitern des Webhooks auf Beiträge — der Fehler steckte
im Kommentar-Webhook, der wenige Stunden vorher als fertig galt.

**FALSCH:**
```ts
const path = `/blog/${encodeURIComponent(post.slug)}`
await fetch(`${base}${path}`, { headers: { 'x-prerender-revalidate': token } })
```

**RICHTIG:**
```ts
// server/utils/revalidate-paths.ts
export function postPaths(slug: string): string[] {
  const encoded = encodeURIComponent(slug)
  return [`/blog/${encoded}`, `/blog/${encoded}/_payload.json`]
}
```

**WARUM:** Eine Nuxt-Seite liegt am Edge in zwei Fassungen. Das HTML bekommt, wer die URL
direkt aufruft; `<pfad>/_payload.json` bekommt, wer innerhalb der Seite dorthin klickt.
Beide sind eigene Cache-Einträge unter derselben `isr`-Regel, und beide enthalten dieselben
Daten — nachgeprüft:

```bash
curl -s "https://eduard-andrae.de/blog/<slug>/_payload.json" | grep -c "Martin"
# → enthält den kompletten Kommentarbaum samt Autorennamen
```

Wer nur das HTML revalidiert, repariert die Seite für Direktaufrufe und lässt sie für jeden
Klick aus der Übersicht veraltet. Das Tückische ist die Prüfmethode: Wer den Fix
kontrollieren will, ruft die URL direkt auf — und sieht genau die eine Fassung, die stimmt.
Der Fehler überlebt seine eigene Verifikation.

Gefunden wurde er nur, weil beim Erweitern auf Beiträge die Frage aufkam, welche Pfade
Vercel überhaupt einzeln cacht. Die Antwort stand im Build-Verzeichnis:
`.vercel/output/functions/` listet für `/blog` einen eigenen Eintrag
`blog/_payload.json-isr.prerender-config.json`.

**→ AUDIT-PERSPEKTIVE:** „In wie vielen Fassungen existiert das?" in
`docs/audit-perspectives.md`.

## Bild-Proxy reicht nicht freigegebene Hosts still durch

**Gefunden:** 19.10.2026, beim Gegenlesen von `proxyForeignImages`, bevor die Änderung
committet war.

**FALSCH:**
```ts
// app/utils/foreign-images.ts — jedes fremde Bild an useImage(), egal welcher Host
url.protocol = 'https:'
return tag.replace(SRC_ATTRIBUTE, ` src="${escapeAttribute(proxy(url.toString()))}"`)
// nuxt.config.ts: domains enthielt bewusst nur die noch erreichbaren Server
```

**RICHTIG:**
```ts
// shared/utils/image-proxy-hosts.ts ist die einzige Liste, nuxt.config.ts liest sie
// (`domains: [...IMAGE_PROXY_HOSTS]`), und der Filter prüft vor dem Proxy-Aufruf:
if (!IMAGE_PROXY_HOSTS.includes(url.hostname.toLowerCase())) return ''
```

**WARUM:** Die Annahme war, dass der Proxy einen nicht freigegebenen Host mit einem Fehler
abweist (Vercel 400, IPX 403). Tatsächlich kommt die Anfrage nie beim Proxy an:
`useImage()` vergleicht den Host vorher mit `image.domains` und gibt bei einem Fehlschlag
die Eingabe-URL unverändert zurück (`@nuxt/image/dist/runtime/image.js`, `validateDomains`
in beiden Providern). Für den Amazon-Zählpixel, tiger-balm-team.de und 1-2-sports.com stand
damit `src="https://<fremder Server>/…"` im HTML, der Browser fragte dort direkt an, jetzt
sogar per https. Die Tests sahen das nicht, weil sie `useImage()` durch einen Stub
ersetzen, der jede URL brav in eine Proxy-URL verwandelt. Der Stub hatte genau das
Verhalten, das der echte Helfer nicht hat.

**→ AUDIT-PERSPEKTIVE:** „Was tut der Helfer, wenn er nicht kann?" in
`docs/audit-perspectives.md`.

## Sichtbarer Text nennt ein Element, das es nicht mehr gibt

**Gefunden:** 21.10.2026, bei der Umbenennung der Werkbank in „trusted blogs“.

**FALSCH:**
```vue
<!-- app/pages/trusted-blogs.vue, Kapitel 05 „Diese Seite“ -->
Das Zifferblatt auf der Seite „Über mich", die Bilderwand auf der Startseite, …
```

**RICHTIG:**
```vue
Der Lageplan auf der Seite „Über mich", die Bilderwand auf der Startseite, …
```

**WARUM:** Die animierte Uhr auf `/ueber-mich` ist am 19.10.2026 entfallen (Commit
`e492144`). Der Commit hat die Über-mich-Seite, ihre Doku und sogar die Namensbegründung in
`docs/werkbank.md` angefasst (dort aus „zeigt das Zifferblatt“ ein bildliches „ist das
Zifferblatt“ gemacht), aber nicht den Fließtext einer **anderen** Seite, der die Uhr
namentlich aufzählt. Kein Test und kein Lint sieht so etwas: Der Satz ist gültiges Deutsch
und gültiges HTML. Gesucht wurde offenbar nach Code-Verweisen (Komponente, Pfad), nicht nach
dem Wort, mit dem Besucher das Element kennen.

**→ AUDIT-PERSPEKTIVE:** „Wer erwähnt, was ich gerade entferne?" in
`docs/audit-perspectives.md`.

## REST-API nimmt `meta` an, speichert es aber nicht

**Gefunden:** 01.11.2026, beim Umzug der Laufstatistik aus TablePress (`docs/statistik.md`).

**FALSCH:**
```php
// wordpress/eddy-laufstatistik/eddy-laufstatistik.php, Version 1.0.0
register_post_type( 'lauf', array( 'show_in_rest' => true, 'supports' => array( 'title' ) ) );
register_post_meta( 'lauf', 'datum', array( 'show_in_rest' => true, /* … */ ) );
```

**RICHTIG:**
```php
register_post_type( 'lauf', array( 'show_in_rest' => true, 'supports' => array( 'title', 'custom-fields' ) ) );
```

**WARUM:** `register_post_meta(..., 'show_in_rest' => true)` reicht nicht. Der REST-Controller
eines Inhaltstyps registriert das Feld `meta` nur, wenn der Typ `custom-fields` unterstützt.
Fehlt es, ignoriert `POST wp/v2/laeufe` das mitgeschickte `meta` kommentarlos und antwortet
trotzdem 201. Der Import meldete 68-mal „angelegt“, und keiner der Läufe hatte ein Datum. Aufgefallen
ist es erst daran, dass die öffentliche Liste leer blieb (sie sortiert nach `datum`). Das
Import-Skript prüft seitdem das Echo der Antwort statt nur den Status.

**→ AUDIT-PERSPEKTIVE:** „Hat der Server wirklich gespeichert, was ich geschickt habe?" in
`docs/audit-perspectives.md`.

## Python-Skripte warten bei jeder Anfrage an WordPress auf IPv6

**Gefunden:** 01.11.2026, als der Import der Laufstatistik nach acht Minuten keine Zeile geschrieben hatte.

**FALSCH:**
```python
urllib.request.urlopen('https://blog.eduard-andrae.de/wp-json/…', timeout=300)
```

**RICHTIG:**
```python
_getaddrinfo = socket.getaddrinfo
socket.getaddrinfo = lambda host, port, family=0, *args, **kwargs: _getaddrinfo(host, port, socket.AF_INET, *args, **kwargs)
```

**WARUM:** `blog.eduard-andrae.de` löst auch auf eine IPv6-Adresse auf, über die keine
Verbindung zustande kommt. Python probiert sie zuerst und wartet den Verbindungs-Timeout ab,
bevor es IPv4 nimmt: gemessen 20,7 s statt 0,6 s für eine leere Liste. curl macht „Happy
Eyeballs“ und zeigt das Problem nie, deshalb wirkte WordPress „einfach langsam“. Die
Gedächtnisnotiz „Bild-Upload dauert pro Datei deutlich über eine Minute“ hat sehr
wahrscheinlich dieselbe Ursache.

**→ AUDIT-PERSPEKTIVE:** „Ist das Werkzeug langsam oder der Server?" in
`docs/audit-perspectives.md`.

## Emoji in einem Meta-Feld bricht das Speichern ab

**Gefunden:** 01.11.2026, beim Import der Laufstatistik (Notiz „öhm, kein Kommentar 🙁“).

**FALSCH:**
```php
'sanitize_callback' => 'sanitize_text_field',   // Plugin eddy-laufstatistik 1.0.1, Feld `notiz`
```

**RICHTIG:**
```php
function eddy_ls_sanitize_text( $value ) {
	return wp_encode_emoji( trim( sanitize_text_field( (string) $value ) ) );
}
// beim Ausgeben: html_entity_decode( $value, ENT_QUOTES | ENT_HTML5, 'UTF-8' )
```

**WARUM:** Die Tabelle `wp_postmeta` dieser Installation steht auf utf8 (3 Byte), Emojis
brauchen utf8mb4 (4 Byte). WordPress fängt das bei Beiträgen selbst ab, indem es Emojis in
HTML-Entitäten umwandelt; bei Meta-Feldern tut es das nicht. Die REST-API antwortete mit
`rest_meta_database_error` (500), hatte den Lauf aber **schon angelegt**, nur ohne die
restlichen Felder. Ein halber Datensatz blieb zurück und hätte beim nächsten Importlauf als
„vorhanden“ gegolten. Im Eingabeformular wäre derselbe Fehler still geblieben:
`update_post_meta()` gibt nur `false` zurück.

**→ AUDIT-PERSPEKTIVE:** „Was passiert mit 4-Byte-Zeichen?" in `docs/audit-perspectives.md`.

## Beitragsbild im Hochformat verliert die Köpfe

**Gefunden:** 01.11.2026 von Eddy, am Halloween-Beitrag (Titelbild 1693 × 2000 px).

**FALSCH:**
```css
/* app/pages/blog/[slug].vue — jedes Bild gleich behandelt */
.post__hero-img { width: 100%; max-height: 30rem; object-fit: cover; }
```

**RICHTIG:**
```vue
<!-- Seitenverhältnis entscheidet (shared/utils/hero-bild.ts) -->
<div v-if="heroBildFormat(post.featuredImageSize) === 'ganz'" class="post__hero--ganz">…</div>
<NuxtImg v-else class="post__hero-img" … />  <!-- mit object-position: 50% 30% -->
```

**WARUM:** Das Banner ist am Desktop etwa 2,5 : 1. `object-fit: cover` mit Standardposition
schneidet mittig zu; von einem Hochformat blieb ein Drittel aus der Bildmitte, also Bauch
statt Gesicht. Bei Querformaten fiel das nie auf, deshalb blieb es unbemerkt, bis zum ersten
Beitrag mit einem Personenfoto im Hochformat als Titelbild. Die Seite kannte die Abmessungen
gar nicht, obwohl WordPress sie in `media_details` mitliefert.

**→ AUDIT-PERSPEKTIVE:** „Was zeigt der Zuschnitt bei einem Hochformat?" in
`docs/audit-perspectives.md`.

**Nachtrag, derselbe Tag:** Die erste Korrektur schnitt Querformate ab 1,4 : 1 weiter auf
30rem zu. Eddys gestaltetes Titelbild (16 : 9, Schrift bis an den oberen und unteren Rand)
hätte dabei Kopfzeile und Datum verloren. Seitdem wird gar nicht mehr beschnitten: ab 1,7 : 1
volle Breite und ganze Höhe, darunter ganz mit unscharfer Füllung. Lehre: Titelbilder sind
nicht nur Fotos. Ein Zuschnitt, der bei Fotos „meist trägt“, zerstört Grafiken mit Text.

## Statistik-Webhook wartet auf den nächsten Blogbesucher

**Gefunden:** 01.11.2026 von Eddy: Eine Laufänderung von 9:41 Uhr war um 10:04 Uhr noch nicht sichtbar.

**FALSCH:**
```php
// eddy-comment-revalidate 1.2
wp_schedule_single_event( time() + 30, EDDY_CR_EVENT, array( 0, 'statistik', '' ) );
```

**RICHTIG:**
```php
// 1.3: einmal pro Anfrage, am Ende, nach dem Senden der Antwort an den Browser
add_action( 'shutdown', 'eddy_cr_send_statistik_now', 100 );   // fastcgi_finish_request(), dann senden
```

**WARUM:** WP-Cron ist kein Zeitgeber, sondern läuft nur bei einem Seitenaufruf von
WordPress. Beim Speichern selbst war die Meldung (30 Sekunden Vorlauf) noch nicht fällig;
danach brauchte es einen weiteren Aufruf, und den gibt es auf einem Blog mit wenig Verkehr
nicht zuverlässig. Der Neubau kam erst, als eine Abfrage von außen WordPress weckte. Der
eigene Test am Mittag hatte das verdeckt: Dabei habe ich `wp-cron.php` von Hand aufgerufen.
Die übrigen Meldungen (Kommentare, Beiträge) laufen weiter über WP-Cron mit 5 Sekunden
Vorlauf und haben dieselbe Schwäche, fallen aber weniger auf, weil Kommentare von Besuchern
kommen und damit selbst Verkehr erzeugen.

**→ AUDIT-PERSPEKTIVE:** „Wer weckt WP-Cron?" in `docs/audit-perspectives.md`.

## Neuer Blog-Link wird auf die alte Domain „korrigiert“

**Gefunden:** 01.11.2026, an Eddys Blogpost-Link beim Halloween-Lauf.

**FALSCH:**
```ts
// shared/utils/lauf.ts: jede eduard-andrae.de-Adresse galt als Altlast der WordPress-Domain
const url = new URL(rewriteLegacyWpUrls(raw.trim()))
// https://eduard-andrae.de/blog/<slug>  →  https://blog.eduard-andrae.de/blog/<slug>
```

**RICHTIG:**
```ts
const url = new URL(EIGENE_BLOGADRESSE.test(roh) ? roh : rewriteLegacyWpUrls(roh))
```

**WARUM:** `rewriteLegacyWpUrls` stammt aus der Zeit, als unter `eduard-andrae.de` nur alte
WordPress-Links vorkommen konnten. Seit dort die Nuxt-Seite läuft, trägt Eddy neue Links
genau so ein. Die Umschreibung erzeugte eine Adresse, die es nicht gibt; dass sie trotzdem
irgendwo ankam, lag nur an der Slug-Vermutung von WordPress, und zwar auf dem WordPress-Blog
statt auf der eigenen Seite. Der Test für die Umschreibung prüfte nur Altlinks, nie einen
neuen.

**→ AUDIT-PERSPEKTIVE:** „Kennt die Umschreibung die neuen Adressen?" in
`docs/audit-perspectives.md`.

## Neues Beitragsbild blitzt auf und verschwindet wieder

**Gefunden:** 01.11.2026, nach dem Tausch der Beitragsbilder bei den zwei neuesten Beiträgen.
Beim Laden zeigte die Seite für einen Sekundenbruchteil das neue Bild, dann wieder das alte.

**FALSCH:**
```ts
// nuxt.config.ts: kein allowQuery, also ein Cache-Eintrag pro Query-Variante
'/blog/**': { isr: 3600 },
```

**RICHTIG:**
```ts
'/blog/**': { isr: { expiration: 3600, allowQuery: [] } },
```

**WARUM:** Das HTML kam frisch vom Webhook und zeigte das neue Bild. Beim Hydrieren lädt der
Browser aber die Daten nach, und zwar von `<pfad>/_payload.json?<buildId>`. Der Webhook
erneuerte `<pfad>/_payload.json` ohne Query. Ohne `allowQuery` sind das für Vercel zwei
Einträge; der vom Browser genutzte blieb bis zum ISR-Ablauf alt und überschrieb das Bild.

Die Doku nahm das Gegenteil an („alle Query-Varianten teilen sich einen Eintrag“), und der
Webhook meldete für beide Pfade korrekt `REVALIDATED`. Geprüft wurde die Payload-URL so, wie
sie im Code steht, nicht so, wie der Browser sie anfragt:

```bash
curl -sI "https://eduard-andrae.de/blog/<slug>/_payload.json"           # age: 990  → neu
curl -sI "https://eduard-andrae.de/blog/<slug>/_payload.json?<buildId>" # age: 2482 → alt
```

Wächter: `server/utils/isr-route-rules.spec.ts` lässt jede `isr`-Regel ohne `allowQuery: []`
scheitern. Zweiter Fall derselben Klasse nach der vergessenen Payload-Datei vom 16.09.2026,
deshalb diesmal ein Test statt nur einer weiteren Regel.

**→ AUDIT-PERSPEKTIVE:** „Fragt mein Test dieselbe URL an wie der Browser?" in
`docs/audit-perspectives.md`.

## Kurzer WordPress-Ausfall wird als 404 gecacht

**Gefunden:** 12.11.2026, beim ersten Lauf des Prüfskripts für die Headless-Weiterleitung
(`scripts/check-headless-redirect.mjs`). Das Skript rief je sechs Seiten parallel bei
WordPress und auf eduard-andrae.de ab. WordPress kam ins Straucheln, und 171 von 246
Beitragsseiten antworteten danach mit 404 (`x-vercel-cache: HIT`, `age: 91`), obwohl
`/api/blog/<slug>` dieselben Beiträge mit 200 lieferte. Behoben nach etwa zehn Minuten:
alle 171 Pfade einzeln mit `x-prerender-revalidate` neu gebaut, danach 246 von 246 mit 200.

**FALSCH:**
```ts
// app/pages/blog/[slug].vue
const { data: post, status } = await useFetch(`/api/blog/${slug}`)
if (status.value === 'error' || !post.value) {
  throw createError({ statusCode: 404, statusMessage: 'Blogbeitrag nicht gefunden' })
}
```

**RICHTIG:**
```ts
const { data: post, error } = await useFetch(`/api/blog/${slug}`)
if (!post.value) {
  const statusCode = wpLoadErrorStatus(error.value) // 404 nur nach echter 404, sonst 503
  throw createError({ statusCode, statusMessage: … })
}
```
Dazu `app/plugins/data-error-status.server.ts`: setzt jede Seite auf 503, deren Daten beim
Server-Rendering fehlen.

**WARUM:** Die Seite übersetzte *jeden* Ladefehler in „gibt es nicht“. Eine 404 ist für
Vercel eine gültige Antwort und bleibt per ISR bis zum Ablauf stehen (`/blog/**`: eine
Stunde). Eine 503 dagegen nicht: Vercel liefert weiter die letzte gute Fassung und versucht
es nach 30 Sekunden erneut. Dieselbe Klasse, harmloser im Bild, bei `/blog` und
`/statistik`: Sie zeigten bei einem Ladefehler einen Fehlerhinweis mit Status **200**, den
ISR genauso festhielt, bei `/statistik` einen ganzen Tag.

Aufgefallen ist es nur, weil das Prüfskript jedes Ziel auch selbst aufrief. Ein Crawler mit
genug paralleler Last hätte denselben Effekt gehabt, ohne dass es jemand merkt. Das Skript
läuft seitdem gedrosselt (zwei parallele Anfragen) und bricht nach drei 5xx-Antworten ab.

**→ AUDIT-PERSPEKTIVE:** „Was cacht die Seite, wenn ihre Datenquelle kurz weg ist?" in
`docs/audit-perspectives.md`.

---

## Kindelemente in `<NuxtImg>` werden still verworfen

**Gefunden:** 13.11.2026, in der Lightbox von `app/pages/trusted-blogs.vue`, beim Austausch
des Make-Screenshots gegen die Explosionszeichnung. Der Fehler bestand seit dem 12.09.2026.

**FALSCH:**
```vue
<NuxtImg :src="shot.src" class="shot__img">
  <p class="shot__hint">
    Klicken oder Escape zum Schließen
  </p>
</nuxtimg>
```

**RICHTIG:**
```vue
<NuxtImg :src="shot.src" class="shot__img" />
<p class="shot__hint">
  Klicken oder Escape zum Schließen
</p>
```

**WARUM:** `<NuxtImg>` rendert ein `<img>`, und das ist ein leeres Element ohne Slot. Was
zwischen Start- und End-Tag steht, landet nirgends: kein Build-Fehler, keine Warnung, kein
Lint-Fund. Das kleingeschriebene `</nuxtimg>` fiel auch nicht auf, weil der Vue-Compiler es
anstandslos als Ende der Komponente nimmt. Der Hinweis „Klicken oder Escape zum Schließen“
stand zwei Monate im Code und nie auf der Seite.

**→ AUDIT-PERSPEKTIVE:** „Steht, was im Template steht, auch auf der Seite?" in
`docs/audit-perspectives.md`.

---

## Link auf eine Adresse, die inzwischen auf die eigene Seite zurückleitet

**Gefunden:** 22.11.2026, von Eddy gemeldet: „Kommentar schreiben“ unter einem Beitrag
öffnete dieselbe Seite in einem neuen Fenster. Der Fehler bestand seit der
Headless-Umstellung am 13.11.2026; der letzte Gast-Kommentar stammt vom 11.11.2026.

**FALSCH** (`app/components/BlogComments.vue`):
```vue
<script setup lang="ts">
/** Zielt auf das native WP-Kommentarformular (`#respond` ist WordPress-Standard). */
const writeUrl = computed(() => `${config.public.wordpressUrl}/${props.slug}/#respond`)
</script>

<NuxtLink :to="writeUrl" external target="_blank">Kommentar schreiben</NuxtLink>
```

**RICHTIG:**
```vue
<button type="button" :aria-expanded="formOpen" @click="toggleForm">Kommentar schreiben</button>
<BlogCommentForm v-if="formMounted" v-show="formOpen" :post-id="postId" :reply-to="replyTo" />
```

**WARUM:** Der Link war beim Schreiben richtig. Falsch wurde er durch eine Änderung an
ganz anderer Stelle: Das Plugin `eddy-headless-redirect` leitet seit dem 13.11.2026 jede
Beitragsadresse des Blogs per 301 auf `eduard-andrae.de/blog/<slug>` um, also genau
dorthin, wo der Link stand. Das Kommentarformular gehörte zum WordPress-Frontend und ist
mit ihm verschwunden.

Warum es neun Tage niemand merkte: Die Umstellung wurde über die Frage „Wohin geht jede
Adresse?“ geprüft (`scripts/check-headless-redirect.mjs`, 272 Adressen, alle grün). Jede
Weiterleitung war korrekt. Nicht geprüft wurde, welche **Funktion** hinter einer Adresse
lag und ob die Nuxt-Seite sie selbst hat. Der Kommentarbereich hatte keinen Test, und ein
Link, der auf die eigene Seite zurückführt, wirft keinen Fehler.

Dieselbe Klasse an drei weiteren Stellen, im selben Zug behoben:

- „Direkt im Blog ansehen“ (Kommentare nicht ladbar) → Knopf „Erneut versuchen“.
- „Alle im Blog lesen“ (mehr als 100 Kommentare) → die Route blättert jetzt selbst weiter.
- „Der Blog ist auch direkt erreichbar“ auf `/blog` bei einem Ladefehler → „Erneut versuchen“.

Bewusst belassen: `KOOPERATION_WERBUNG_ARCHIV` (`/tag/werbung/`) und der Blog-Link im
Lebenslauf (`app/utils/cv.ts`) landen über die Weiterleitung auf `/blog`. Das ist kein
toter Weg, aber ein Umweg: Die Nuxt-Seite hat kein Schlagwort-Archiv, auf das der erste
direkt zeigen könnte.

**→ AUDIT-PERSPEKTIVE:** „Führt jeder Link auf die eigene WordPress-Domain noch irgendwohin?"
in `docs/audit-perspectives.md`.

---

## Eigener Weg an einem Filter vorbei, der das Original an eingebauten Merkmalen erkennt

**Gefunden:** 28.11.2026, von Eddy gemeldet: Sein Testkommentar über das neue Formular „ist
nirgendwo angekommen“. Er lag im Spam (ID 140805), wie schon der Testkommentar vom
22.11.2026 (ID 140801). Der Fehler bestand seit dem ersten Tag des Formulars.

**FALSCH** (`wordpress/eddy-headless-redirect/`, Version 1.3.0):
```php
// „exakt der Weg des alten Formulars“
$comment = wp_handle_comment_submission( array( /* Felder aus dem JSON-Body */ ) );
```

**RICHTIG** (Version 1.3.1):
```php
add_filter( 'akismet_comment_nonce', 'eddy_hr_akismet_nonce_inactive' );   // 'inactive' statt 'failed'
add_filter( 'akismet_request_args', 'eddy_hr_akismet_request_args', 10, 2 ); // permalink, POST_ak_js
$comment = wp_handle_comment_submission( array( /* … */ ) );
// danach Filter entfernen; bei Spam: eddy_hr_notify_spam( $comment )
```

**WARUM:** Die PHP-Funktion war dieselbe wie beim alten Formular, die **Anfrage** nicht.
Akismet liest neben dem Kommentar `$_POST` und `$_SERVER` aus: seinen eigenen Nonce, das
per JavaScript gesetzte Feld `ak_js`, die verweisende Seite. Das Theme-Formular bringt das
alles mit, weil Akismet es dort einbaut. Ein JSON-Body von einer anderen Domain bringt
nichts davon mit, und Akismet meldete seinem Dienst „Nonce fehlgeschlagen“, kein
JavaScript, fremde verweisende Seite.

Zwei Dinge haben es verdeckt:

- Der erste (versehentliche) Kommentar über die Route kam per curl und wurde freigegeben.
  Daraus hatte ich geschlossen, der Weg funktioniere bis zum gespeicherten Kommentar. Über
  die Spam-Bewertung sagte er nichts.
- Den Spam-Befund vom 22.11.2026 habe ich auf meinen ferngesteuerten Browser
  (`HeadlessChrome`) geschoben. Das war eine Vermutung, die ich nicht prüfen konnte, und ich
  habe den Quelltext von Akismet erst gelesen, als ein echter Browser dasselbe Ergebnis
  brachte.

Dazu kam, dass der Fehlschlag unsichtbar war: Das Formular zeigt bei Spam bewusst „wartet
auf Freigabe“, und WordPress benachrichtigt bei Spam niemanden.

**→ AUDIT-PERSPEKTIVE:** „Was liest ein Prüfer außer den Daten, die ich ihm übergebe?" in
`docs/audit-perspectives.md`.


## robots.txt fiel in die Catch-all-Route und landete bei WordPress

**Gefunden:** 28.11.2026, bei der Analyse der Search Console (172 von 256 Sitemap-Adressen
nicht indexiert). Konzept: `docs/blog-archiv.md`.

**FALSCH:** keine Datei `public/robots.txt`. Der Kommentar in `app/pages/[...slug].vue`
behauptete, statische Dateien wie `/robots.txt` würden vor dem Router bedient.
```
GET https://eduard-andrae.de/robots.txt
→ 301 https://blog.eduard-andrae.de/robots.txt   (Regeln von WordPress, keine Sitemap-Zeile)
```

**RICHTIG:**
```
public/robots.txt
User-agent: *
Allow: /

Sitemap: https://eduard-andrae.de/sitemap.xml
```

**WARUM:** Der Kommentar stimmte nur für Dateien, die es gibt. Eine fehlende Datei ist
für den Router ein unbekannter Pfad, und genau den schickt die Catch-all-Route an
WordPress. Google folgt der Weiterleitung zwar, liest dann aber die Regeln einer anderen
Seite (`Disallow: /comment*` usw.) und findet keinen Hinweis auf die Sitemap. Wächter:
`server/utils/sitemap-exclude.spec.ts`.

**→ AUDIT-PERSPEKTIVE:** „Antwortet jeder Maschinenpfad mit 200 und eigenem Inhalt?“ in
`docs/audit-perspectives.md`.

## noindex-Seiten in der Sitemap

**Gefunden:** 28.11.2026, Search Console: „Durch noindex-Tag ausgeschlossen“.

**FALSCH:** `/datenschutz` und `/impressum` setzen `useSeoMeta({ robots: 'noindex' })`,
das Sitemap-Modul findet sie trotzdem als feste Seiten und listet sie.

**RICHTIG:**
```ts
sitemap: {
  sources: ['/api/__sitemap__/posts'],
  exclude: ['/datenschutz', '/impressum'],
}
```

**WARUM:** `@nuxtjs/sitemap` liest kein `useSeoMeta` aus den Seiten; es sieht nur die
Dateien in `app/pages/`. Die beiden Angaben widersprechen sich also, ohne dass eine Stelle
davon weiß. `server/utils/sitemap-exclude.spec.ts` sucht jede Seite mit `noindex` und
verlangt sie in `exclude`.

**→ AUDIT-PERSPEKTIVE:** „Antwortet jeder Maschinenpfad mit 200 und eigenem Inhalt?“ in
`docs/audit-perspectives.md`.

## Rund 200 Beiträge ohne einen einzigen internen Link

**Gefunden:** 28.11.2026, Search Console: 160 Adressen „Gefunden – zurzeit nicht
indexiert“.

**FALSCH:** Beiträge nur über `/blog` (30 neueste, „Ältere laden“ als JavaScript-Knopf)
und die Sitemap erreichbar; Beitragsseiten verlinkten keinen anderen Beitrag.

**RICHTIG:** `/blog/archiv` mit allen Beiträgen als echte Links, verlinkt aus Footer,
`/blog` und jeder Beitragsseite; am Ende jedes Beitrags Älter/Neuer und bis zu drei
verwandte Beiträge (`BlogWeiterlesen.vue`).

**WARUM:** „Mehr laden“ ist für Besucher bequem, für einen Crawler aber eine Sackgasse:
Er klickt keine Knöpfe. Eine Adresse, die nur in der Sitemap steht, stuft Google als
unwichtig ein und stellt sie zurück.

**→ AUDIT-PERSPEKTIVE:** „Ist jede indexierbare Seite über echte Links erreichbar?“ in
`docs/audit-perspectives.md`.

---

## Neuer Kommentar blitzt auf und verschwindet: Nuxt beantwortet die Payload aus einem eigenen Speicher

**Gefunden:** 28.11.2026, von Eddy gemeldet: Sein Kommentar wurde veröffentlicht, die Mail
kam, nach dem Neuladen der Seite war er nicht zu sehen. Der Fehler bestand vermutlich, seit
das Projekt eine Nuxt-Version mit Laufzeit-Payload-Speicher nutzt (installiert: 4.4.8).

**FALSCH** (`nuxt.config.ts`, implizit):
```ts
nitro: {
  // nichts: Nuxt legt Payloads von ISR-Seiten in `cache:nuxt:payload` (Arbeitsspeicher,
  // ohne Ablauf) und beantwortet `_payload.json` daraus
}
```

**RICHTIG:**
```ts
nitro: {
  storage: { 'cache:nuxt:payload': { driver: 'null' } },
  devStorage: { 'cache:nuxt:payload': { driver: 'null' } },
}
```

**WARUM:** Der Webhook lässt Vercel HTML und Payload einer Seite neu aufbauen
(`server/utils/revalidate-paths.ts`). Das HTML rendert Nuxt jedes Mal neu. Für die Payload
sieht der Renderer zuerst in einem eigenen Speicher nach und gibt zurück, was dort liegt.
Hatte die Function-Instanz die Seite schon einmal gerendert, kam die damalige Fassung zurück,
und Vercel speicherte sie als frisch. Ergebnis: HTML mit dem neuen Kommentar, Payload ohne.
Der Browser hydriert aus der Payload, der Kommentar verschwindet.

Warum es so lange unbemerkt blieb:

- `revalidatePaths` prüft `x-vercel-cache` und den Status. Beides war in Ordnung: Vercel
  HAT die Payload neu angelegt, nur mit altem Inhalt. Die Doku nennt das schon „Ein 200 ist
  kein Beweis“, geprüft wurde trotzdem nur die Hülle.
- Der Fehler tritt nur auf, wenn dieselbe Instanz die Seite zweimal rendert. Nach einem
  Deploy oder einer Pause ist der Speicher leer und alles stimmt. Wer direkt nach einem
  Deploy nachmisst, sieht den Fehler also nicht.
- Das Beitragsbild vom 01.11.2026 („blitzt auf und verschwindet“) wurde mit `allowQuery`
  erklärt. Die Erklärung war richtig belegt, aber dieselbe Erscheinung hatte hier eine
  zweite, unabhängige Ursache.

**→ AUDIT-PERSPEKTIVE:** „Enthält die neu gebaute Fassung auch den neuen Inhalt?" in
`docs/audit-perspectives.md`.

---

## Link über eine Weiterleitung, die ankommt, aber nicht dort, wo der Text verspricht

| Feld | Inhalt |
|------|--------|
| Klasse | Unvollständig |
| Gefunden | 2026-11-29, von Eddy gemeldet |
| Schwere | Mittel |

Auf `/kooperationen` führte „Alle als Werbung gekennzeichneten Beiträge im Blogarchiv“ auf die
neuesten Beiträge statt auf die gekennzeichneten.

**FALSCH** (`app/utils/kooperationen.ts`):
```ts
/** Schlagwort-Archiv aller gekennzeichneten Beiträge. Auf `/blog` gibt es keinen Schlagwort-Filter. */
export const KOOPERATION_WERBUNG_ARCHIV = 'https://blog.eduard-andrae.de/tag/werbung/'
```

**RICHTIG:**
```ts
export const KOOPERATION_WERBUNG_ARCHIV = '/blog/archiv/werbung'
```
dazu die Ansicht `/blog/archiv/werbung` (`docs/blog-archiv.md`), gespeist aus `tags` und
`categories` jedes Beitrags (`istWerbung()`).

**WARUM:** Seit der Headless-Umstellung (13.11.2026) leitet `eddy-headless-redirect` jede
Adresse ohne eigene Entsprechung auf `eduard-andrae.de/blog` um, `/tag/werbung/` also auch.
Der Link kam an, ohne Fehler, auf einer echten Seite, nur nicht auf der versprochenen Liste.

Die Stelle war bekannt: Der Eintrag zum Kommentar-Link (22.11.2026, oben) nennt sie unter
„Bewusst belassen“ und nennt das Ergebnis „kein toter Weg, aber ein Umweg“. Geprüft wurde
nach der Audit-Frage „Landet er auf der Seite, auf der er steht?“. Das war nicht der Fall,
also galt er als lebendig. Die Frage, ob das Ziel noch hält, was der Linktext sagt, stellte
niemand. Ein Link auf `/blog` mit dem Text „alle als Werbung gekennzeichneten Beiträge“ ist
für den Leser so kaputt wie ein 404, nur leiser.

Analogie-Suche: Der einzige weitere Link aufs WordPress-Frontend ist „Eddys Laufblog“ im
Lebenslauf (`app/utils/cv.ts`). Er landet auf `/blog`, und das ist dort genau das
Versprechen. Bleibt.

**→ AUDIT-PERSPEKTIVE:** „Hält das Ziel einer Weiterleitung, was der Linktext verspricht?" in
`docs/audit-perspectives.md`.

---

## Utility mit `inline-flex` nach einem Inline-Element: Abstand nach oben greift nicht

| Feld | Inhalt |
|------|--------|
| Klasse | Handwerklich |
| Gefunden | 2026-11-29, beim Screenshot der Werbung-Ansicht |
| Schwere | Mittel (Optik) |

Im Kopf von `/blog/archiv` standen „← Zum Blog“ und die Kennzeile „—— Archiv“ in derselben
Zeile; der Strich der Kennzeile wirkte wie eine Unterstreichung des Zurück-Links. Seit dem
ersten Tag der Seite (28.11.2026).

**FALSCH** (`app/pages/blog/archiv/[[auswahl]].vue`):
```css
.head__back { display: inline-flex; }
/* Utility `kicker`: display: inline-flex */
.head__kicker { margin-top: 2.25rem; }
```

**RICHTIG:**
```css
.head__kicker {
  display: flex;
  margin-top: 2.25rem;
}
```

**WARUM:** Die Utility `kicker` (`app/assets/css/main.css`) ist `inline-flex`, damit Strich
und Text nebeneinander sitzen. Überall sonst steht sie als erstes Element im Container,
darum fiel das nie auf. Folgt sie einem anderen Inline-Element, teilen sich beide eine
Zeile, und `margin-top` verschiebt nur die Kennzeile innerhalb dieser Zeile.
Andere Stelle mit demselben Muster: keine (geprüft per `grep -B3 'class="kicker'`; auf der
Beitragsseite folgt dem Zurück-Link ein Block-Absatz).

**→ AUDIT-PERSPEKTIVE:** „Steht ein Inline-Element dort, wo das Layout eine eigene Zeile
erwartet?" in `docs/audit-perspectives.md`.
