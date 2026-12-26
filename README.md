# imarket2web - agency site

Static HTML. No build step. Deploy the folder as-is to any static host (Netlify, Vercel, Cloudflare Pages, nginx).

## Structure

```
index.html                        Homepage
work/index.html                   Portfolio index - all 5 projects
work/permanent-guru/index.html    Case study - permanent makeup, Poznań PL
work/massage4you/index.html       Case study - massage & wellness, Poznań PL
work/stin-tattoo-studio/index.html Case study - tattoo studio, Prague CZ
work/beauty-massage/index.html    Case study - massage studio, Prague 4 CZ
work/migrona/index.html           Case study - freight forwarding, Tallinn EE
assets/site.css                   All styles (Signal design system tokens + components)
assets/site.js                    Mobile menu + footer year
images/                           Logo files
images/work/                      Project screenshots (see below)
robots.txt, sitemap.xml
```

CSS and JS are shared across all pages, so a token change in `assets/site.css` updates the whole site.

## Local preview

```
npx http-server -p 8080
```

Then open <http://localhost:8080>.

## Deployment

All internal links are **relative** (`../assets/site.css`, not `/assets/site.css`).
This is deliberate: the site has to work in two places at once.

| Target | URL | Works? |
|--------|-----|--------|
| GitHub Pages project site | `alporokh.github.io/imarket2web/` | yes - served from a subpath |
| Custom domain | `imarket2web.com/` | yes - served from root |

Root-absolute paths would 404 on GitHub Pages, because `/assets/site.css` resolves to
`alporokh.github.io/assets/site.css` rather than `alporokh.github.io/imarket2web/assets/site.css`.
**If you ever reintroduce a leading slash on an internal link, it will break the GitHub Pages
build and work fine locally** - which is the worst combination. Keep them relative.

`.nojekyll` (empty file, repo root) is required. Without it GitHub Pages runs Jekyll,
which renders `README.md` as the site instead of serving `index.html`.

### Canonical tags

Every page declares `<link rel="canonical" href="https://imarket2web.com/...">`. That is
correct once the custom domain is live, and tells Google to ignore the GitHub Pages copy
in the meantime. If GitHub Pages is going to be the permanent public address, the
canonicals and `sitemap.xml` need rewriting to `alporokh.github.io/imarket2web/`.

## Adding project screenshots

Every image slot is a styled placeholder with the exact `<img>` tag to paste, in an
HTML comment right above it. Search for `Replace with:` to find them all.

Drop files into `images/work/` using this naming:

| File                              | Where it appears                          | Suggested size |
|-----------------------------------|-------------------------------------------|----------------|
| `<slug>-cover.jpg`                | Homepage grid + portfolio index card      | 1200×800       |
| `<slug>-hero.jpg`                 | Case study hero                           | 1200×900       |
| `<slug>-01/02/03.jpg`             | Case study screenshot strip               | 800×600        |

Slugs: `permanent-guru`, `massage4you`, `stin-tattoo`, `beauty-massage`, `migrona`.
(The Migrona cover is full-width - use 1600×900.)

Then run:

```
node tools/apply-images.js           # dry run - shows what it would change
node tools/apply-images.js --write   # apply
```

It finds each placeholder, checks whether the image actually exists, and swaps
in the `<img>` tag with the right relative path, alt text, dimensions and
`loading` attribute. Safe to run repeatedly - placeholders whose file is still
missing are left alone and listed, so you can add images a few at a time.

There are **30 image slots**: 5 covers (homepage + portfolio index share them),
5 case-study heroes, and 20 screenshot-strip images (4 per case study).

Keep `width`/`height` on every image - they prevent layout shift (Core Web Vitals).

## Placeholders still to fill

These are deliberate. Nothing unverified was published as fact.

- `[ADD VERIFIED DATA]` - results panels on all five case studies. Fill only from
  GA4 / Search Console, and state the date range the number covers.
- `[ CLIENT QUOTE - to collect ]` - testimonial blocks on four case studies.
  Permanent Guru has a real one from Iryna Malaniak; the homepage band carries
  the same quote.
- `[YOUR EMAIL]` and `[COMPANY / NIP DETAILS]` - footer, every page, plus `/privacy/`.
- `WEB3FORMS_KEY` in `assets/estimator.js` - the estimator cannot email until this is set.
- Layer checklists (`layers-list`) on each case study mark which of the 8 growth-system
  layers are live vs. in progress. Verify these match reality before launch.

## Pages linked but not yet built

The nav and footer link to pages that do not exist yet:
`/services/` (and its 7 sub-pages), `/about/`, `/insights/`, `/contact/`,
and the `/pl/` and `/uk/` language versions. These links were in the original
homepage design. Build them or trim the nav before launch - live 404s in the
main navigation hurt both trust and crawling.

## Project estimator (`/estimate/`)

A six-step questionnaire that prices a project in the browser and can email the
result. No backend - the maths runs client-side, so it works on GitHub Pages.

### Changing prices

Every price lives in **one object** at the top of `assets/estimator.js`: `RATES`.
Nothing else in the file needs editing. The figures there come from the real rate
card:

| Item | Price |
|---|---|
| Website, up to 4 pages (+ design system, logo, form, Sheets) | €500 |
| Website, up to 10 pages (+ GBP, design system, logo, form, Sheets) | €800 |
| Larger site, 10+ pages | from €800 |
| SEO strategy + keywords + GBP + content + 2 posts + GSC + GA4 | €300 |
| Google Business Profile setup/optimisation | €150 |
| Blog + 5 articles | €150 |
| GA4 + Search Console + conversions | €250 |
| n8n automation | from €300 |
| Social optimisation + 16-post calendar + reels | €200 |

**Two values are assumptions, not from the rate card** - change them to whatever
you actually charge:

- `extraLanguagePct: 0.35` - each additional language adds 35% of the website base
- `rushPct: 0.25` - fast-track surcharge

`rangeUpliftPct: 0.30` sets how far above the floor the quoted range goes.

The 10-page package declares `bundles: ['gbp']`, so if someone picks that package
*and* the GBP add-on, the add-on shows as "included" instead of being charged
twice. Add the same key to any other package that already contains an add-on.

### Turning on email delivery

1. Get a free access key at <https://web3forms.com> (they email it to you; no account).
2. Put it in `WEB3FORMS_KEY` in `assets/estimator.js`. That single constant is
   pushed into the form's hidden field at runtime, so it is never set twice.
3. In the Web3Forms dashboard, **turn on Auto Reply** - otherwise only you receive
   the estimate and the client gets nothing.

Until a key is set, the form shows a plain "not configured yet" message rather
than failing silently.

### Design decisions worth keeping

- **The estimate is not gated.** People see the number before being asked for an
  email. Higher completion, and it avoids collecting personal data as the price of
  information - which matters under GDPR.
- **A honeypot field** (`botcheck`) catches bots without a CAPTCHA.
- **The range is presented as a ballpark, not a quote**, in the UI and in the
  emailed text.

## Scroll-scrub (homepage)

The hero-to-section-02 transition uses **CSS scroll-driven animations**
(`animation-timeline: view()`), not a JavaScript scroll handler. It runs off the
main thread, so it cannot drop frames while the page is still loading, and it
tracks scroll position rather than playing a fixed timeline - so it is naturally
interruptible and reversible.

Guarded twice: `@supports (animation-timeline: view())` and
`@media (prefers-reduced-motion: no-preference)`. Browsers without support get the
static page, which is already correct - nothing is hidden behind the animation.

Easing is `linear` on purpose. A scrub has to follow the finger 1:1; any curve
makes it feel laggy and disconnected from the gesture.

## Privacy, consent and fonts

### The site tracks nothing

Worth knowing before anyone adds a script: **this site sets no cookies and makes
no third-party requests.** The fonts are self-hosted (`assets/fonts/`, 16 woff2
files, latin + latin-ext + cyrillic), so not even Google sees a visitor IP. The
estimator does its maths in the browser.

That is why the banner does not say "we use cookies" - it would be false.

### Consent banner

`assets/consent.js` injects it on every page. It is a consent gate for
**analytics**, which is the only thing here that would ever need one.

- Sets **Google Consent Mode v2 defaults to denied** before anything else runs,
  which is what Consent Mode requires.
- Choice is stored in `localStorage` (not a cookie) under `i2w-consent`.
- Refusing is exactly as easy as accepting - same size, same prominence, one
  click each. That is a GDPR requirement, not a style choice.
- Withdrawable any time via **Privacy settings** in the footer
  (any `[data-privacy-settings]` element reopens it).
- Fires a `consent:changed` event if you want to hook anything else up.

**To add GA4 later:** set `MEASUREMENT_ID` in `assets/consent.js`. That is all.
The script loads gtag only after consent is granted and updates it on withdrawal,
so nothing else needs touching.

### Privacy page

`/privacy/` is filled in with the real controller details: Olena Porokh,
NIP 9721328238, imarket2web@gmail.com, 24-month retention.

**One thing still missing:** the registered address, marked
`[REGISTERED ADDRESS - add before launch]`. GDPR expects a controller postal
address. Everything else is complete.

This is written to be read by a human rather than to imitate a law firm, and it
describes what the site actually does. It is not legal advice.

### Fonts

Self-hosted from `assets/fonts/`, declared at the top of `assets/site.css`.
Archivo has no Cyrillic subset on Google Fonts, so Ukrainian text ("Українська")
falls back to the system stack - it did before too; self-hosting did not change
it. If you want Cyrillic in Archivo you need a different family or a subset from
elsewhere.

Do not re-add the Google Fonts `<link>` tags. That would reintroduce the only
third-party request on the site and make the privacy page inaccurate.

## Content Security Policy

Every page carries a `<meta http-equiv="Content-Security-Policy">` right after
`<meta charset>`. GitHub Pages cannot send response headers, so the policy has
to live in the HTML, which has two consequences:

- It is **enforced** - a meta tag cannot be Report-Only. Anything not on the
  list is blocked, not just logged.
- `frame-ancestors` is ignored in a meta tag, so it is left out; clickjacking
  protection needs a host that sends headers (e.g. Cloudflare Pages `_headers`).

`script-src` allows inline scripts by sha256 hash: the two GA4 blocks in every
`<head>` (Consent Mode default and `gtag('config')`), plus one each in
`lab/scrub/`, `lab/space/` and `space-effect/privacy/`. **Editing any inline
script, even whitespace, changes its hash and the browser will refuse to run
it** - DevTools prints the expected `sha256-...` value in the error; add it to
the meta tag on every page (search-and-replace the whole `content="..."`).
A new third-party script, image, font or form endpoint likewise needs its host
added to the matching directive.

## Estimator backend - Google Sheet + automated reply

The estimator posts to a **Google Apps Script** you own. That one script does
three things: writes the lead into a Google Sheet, emails the estimate to the
person who asked for it, and emails you a copy. No third-party form service,
and the mail goes out from your own Gmail.

**Sheet:** [imarket2web - Estimator leads](https://docs.google.com/spreadsheets/d/1rQQSdr7Lj_7mefZ7xW31CBGxCdlrwrV9mr-VtntRUMg/edit)

### Setup (once, ~5 minutes)

1. Open the Sheet → **Extensions → Apps Script**.
2. Delete the placeholder code, paste in all of `tools/apps-script/Code.gs`, save.
3. Run the `setup` function once. Authorise it when asked - that is it asking
   permission to write to your own Sheet and send mail as you. The
   "Google hasn't verified this app" warning is normal for your own scripts:
   **Advanced → Go to (project name)**.
4. **Deploy → New deployment → Web app.**
   - Execute as: **Me**
   - Who has access: **Anyone** - not "Anyone with a Google account", or the
     website cannot reach it.
5. Copy the `/exec` URL and paste it into `ENDPOINT` in `assets/estimator.js`.
6. Submit a test from the live site. One row in the Sheet, two emails.

If you later edit `Code.gs`, you must **Deploy → Manage deployments → edit →
New version**, or the site keeps calling the old copy. This catches everyone once.

### If the form says it cannot reach the script

Open the /exec URL in a private browsing window. You should see
`{"ok":true,"service":"imarket2web estimator"}`. If you get a **Google sign-in
page** instead, the deployment is asking visitors to log in, so the website
cannot reach it:

**Deploy → Manage deployments → pencil icon → Who has access → Anyone → Deploy.**

"Anyone" and "Anyone with a Google account" are different settings, and only
the first one works for a public form.

### What lands in the Sheet

One row per submission: timestamp, name, email, estimate low/high, currency,
timeline, goal, website package, languages, fast-track, add-ons, message,
consent, the full text breakdown, and source.

### Switching back to Web3Forms

Set `PROVIDER = 'web3forms'` and put the access key in `ENDPOINT`. Note that on
their free tier the auto-reply is a paid feature, so only you would get the mail.

### Why the request has no Content-Type header

Apps Script cannot answer a CORS preflight. Sending the body as a plain string
makes it a "simple" request, which skips the preflight entirely. Do not add a
`Content-Type: application/json` header to that fetch - it will start failing.

## Insights (`/insights/` and the three blogs)

The hero is a map of Europe with Santa flying over it (`assets/europe.js`,
`assets/europe.css`, `images/europe/`). EU members are blue. Gold marks the ten
countries on their way in: the nine official candidates plus Kosovo, which has
applied (European Commission enlargement package, November 2026).

- Borders are Natural Earth 1:10m (public domain), from its Ukrainian edition,
  so Crimea is part of Ukraine. The default edition draws it as Russian: do not
  swap it in. Kosovo comes from the default edition.
- When a country joins, move its `<path>` in `map.svg` to the blue group and
  change the counts and the image description on all four pages.
- After the holidays, remove the `europe-santa` image and the `europe.js` script
  tag from the four pages. The map stays.

**To publish the first article:** delete the `.empty-state` block in
`insights/index.html` and uncomment the article grid below it. Each article is
its own folder, e.g. `insights/why-one-page-per-treatment/index.html`.

## Hero - the walk

The four home pages open on a snowy old-town street at dusk. Scrolling walks
down it: each shop is a real client with their real website in the display
window, and the last shop, on a small square, carries the visitor's name.
`assets/walk.js` draws it, `assets/walk.css` lays it out, and the pattern comes
from the MIT-licensed [walk-in skill](https://github.com/Motionsites-AI/walk-in-skill).

- **Six pictures, no library.** `images/walk/` holds the opening view
  (`snow.webp`), four pictures with two house fronts each (`shops-1` to
  `shops-4`) and the last square. They were made with Nano Banana 2.
  `ground.webp` is the opening's snow laid flat. `walk.js` builds a 3D street
  from them with WebGL2 and stands the screenshots behind the shop windows.
- **Nothing runs or downloads until the visitor scrolls, taps, types or moves
  the pointer.** Until then the page shows `snow.webp` (or `snow-tall.webp`).
- **Falling snow** stops 18 seconds after the last interaction, and all drawing
  stops with it.
- **Reduced motion, no WebGL2, no scripts, or a phone held sideways:** the still
  stays and the captions become a plain list of clients.

**To add a client:** add an `<li data-img>` to `.walk-stops` on all four home
pages and change the "1 of 8" counts. The street grows by itself. From the ninth
client on, house fronts repeat until `HOUSES` in `walk.js` gets a new one.
`snow-tall.webp` is a capture of the first frame on a phone. If the opening view
changes, take a new one, or the picture will jump when the walk wakes up.

The shop windows are lit in neutral white, like studio spotlights. The colour is
in the pictures themselves; `walk.js` adds two soft lights per window.

## Service heroes - fireworks

`assets/fireworks.js` puts fireworks behind the text of any hero marked
`data-fireworks`: all service pages, the services overview and the free audit
page, in every language. It starts after the page has loaded and rests 40
seconds after the last input. To end the show, remove the script tag.

## Section 05 - the eight steps shuffle and deal

`assets/shuffle.js`. The process cards gather into a loose pile, then deal out
to their real grid positions in order, 01 through 08. The order is the point:
the section says "Eight steps, then it loops", so watching them land in
sequence says the same thing as the copy.

It is a FLIP run backwards, and the grid is never touched:

1. Measure where each card actually is.
2. Transform it back toward the centre of the grid, rotated and slightly
   small, with no transition - so the stacking is never seen.
3. Remove the transform with a transition and a per-card delay, so they
   travel out to their real places one after another.

Because the end state is *no transform*, the layout stays correct at every
width and nothing is left pinned to a hardcoded position. If the script never
runs, the cards are simply already where they belong.

Per-element overrides: `data-shuffle-spread`, `data-shuffle-tilt` and
`data-shuffle-stagger` on the container. The two lists in section 04 use gentler
values than the process grid - short lines in a narrow card need less travel
than large cards do.

Defaults at the top of the file: `STAGGER` (70ms between cards),
`DURATION` (620ms each), `SPREAD` (how tightly they pile) and `TILT`
(max rotation). Total run is about 1.1s.

Plays **once**, when the section first comes into view - repeating it on every
scroll past would turn a nice moment into a tic. Reduced motion gets a plain
staggered fade instead, which still shows the order.

To use it elsewhere, add `class="shuffle" data-shuffle` to any grid container.

## Section 02 - infinite gallery

The six service cards scroll as two rows moving in opposite directions,
looping forever. Pure CSS, no JS.

**How the seam is hidden:** each row holds its 3 cards **three times**, and the
track translates by exactly `-33.3333%`. At the moment the animation restarts,
the frame is pixel-identical to the frame before it, so there is no jump. If
you add or remove cards, keep three copies and that percentage stays right.

Only the first copy is real. The other two carry `aria-hidden="true"` and
`tabindex="-1"`, so screen readers and the keyboard meet each service **once**,
not three times.

Speed is per row: `galScroll 64s` and `galScrollRev 74s`. Deliberately
mismatched - equal speeds make the two rows look mechanically linked.

**It pauses on hover and on keyboard focus.** That is not decoration: WCAG
2.2.2 requires moving content to be pausable, and these cards are text people
need to read. Reduced motion stops the animation entirely and hands the row
back to normal horizontal scrolling with snap points, so every card stays
reachable.

The row is full-bleed out of `.wrap` via negative margins, with a mask that
fades cards at both edges rather than cutting them off.

## Light wave - shimmer, then land on Enquiries

`assets/lightwave.js`. A shimmer runs letter by letter across "Every layer
makes the next one cheaper", and where it finishes a gleam leaves the line,
travels out and down, and lands on the blue Enquiries card.

**Splitting the heading.** Each letter needs its own element. Two things that
normally break when text is split this way are handled:

- Words are wrapped too, as `inline-block`, so a line can only break between
  words. Splitting into bare letters lets the browser break a word anywhere.
- The heading keeps an `aria-label` with the original sentence, so screen
  readers get a sentence rather than a pile of spans.

The split runs in JS, not in the markup, so the HTML stays readable. Verified
that the rendered text is character-identical afterwards and the blue accent
word survives intact.

The shimmer keyframe uses `color: inherit` at both ends, so cream letters
return to cream and the accent word returns to blue - one keyframe, both cases.

**Routing.** The cards are a 4x2 grid with the blue one bottom-right, putting
card 04 directly above it, so a straight diagonal would cut across other cards.
The path instead leaves the last letter, crosses the space right of the copy,
drops through the gutter beside the grid, and curves back into the blue card
from its right edge. Verified by sampling the generated bezier against every
card box: 01-07 clear, only 08 entered.

Timing: `STAGGER` 18ms per letter, `SHIMMER` 620ms each, `TRAVEL` 1300ms.
The wave crosses in about 580ms and the gleam leaves at about 700ms.

Runs at 900px and up. Reduced motion skips the shimmer and the travel and
simply lights the card.

### Client screenshots

The five project screenshots are in `images/work/` as WebP, 1400px wide.

They were supplied as PNGs at ~2800px (11.29 MB for the five). Re-encoded at
1400px WebP q80 they come to **0.25 MB total - 98% smaller**, which matters on
a site whose own copy sells Core Web Vitals. The originals are still in
`images/` if you need to re-export at another size; nothing on the site loads
them.

To re-do the optimisation after replacing a source file:

```
npx sharp-cli -i images/<file>.png -o images/work/<slug>.webp resize 1400 --withoutEnlargement -- webp --quality 80
```

Still placeholders: the three screenshot-strip images per case study
(`<slug>-01/02/03.jpg`), which want interior shots rather than the homepage.

### How screenshots are presented

A `.shot` that still holds a placeholder keeps its fixed height - an empty box
needs one. A `.shot` holding a real screenshot does not: it takes the image's
own proportions via `height: auto`, so the whole page top shows instead of a
slice cropped from the middle.

That distinction is what `.shot:has(img)` does, at the end of `site.css`. The
`!important` on the height is deliberate and commented: six context rules set a
fixed height on `.shot`, all more specific than `:has(img)`, and one override
beats adding `:not(:has(img))` to every one of them.

Because every `<img>` carries its real `width` and `height`, the browser
reserves the correct space before the file loads, so nothing jumps.

If a screenshot ever needs cropping instead - a very tall capture, say - set
`aspect-ratio` on that `.shot` and give the image
`object-fit: cover; object-position: top`, which shows the hero rather than
the middle.

### Case band background

The "Inside a project" band on the homepage uses `images/case-lilies.webp`
(2400x1029, 56 KB) instead of the old flat peach.

The base colour `#021B26` in the `.case` rule is **sampled from the photograph's
own left-hand area**, and a gradient carries that colour across the copy. That
is why the join is invisible: the CSS colour and the image agree exactly. If you
swap the image, resample it or the seam will show.

Everything inside the band is restyled for dark - white cards would read as
holes punched in the photograph. The stat cards and the quote become glass with
a `backdrop-filter`, with an opaque fallback for browsers without it.

Below 900px the photo becomes a texture at 42% with a flat scrim over it: at
phone width you only see a slice of the composition, and the copy needs solid
ground more than it needs flowers.

The image was generated rather than licensed, so there is no attribution to
carry. Swap it for a photograph whenever you have one - the only things tied to
the file are the sampled colour and the `.case::before` URL.

### About the testimonial

The Permanent Guru quote appears in two places: the homepage "Inside a project"
band and the Permanent Guru case study. It is reproduced word for word.

**No `Review` schema is attached, deliberately.** Google does not show rich
results for reviews a business publishes about itself, so marking it up gains
nothing and risks a manual action for self-serving review markup. It is plain
content, which is the correct treatment.

`.quote.is-real` styles it as testimony rather than a placeholder - smaller,
darker, left-aligned with a 60ch measure. Centring three sentences leaves both
edges ragged and is measurably harder to read. The four case studies still
waiting on quotes keep the old muted centred treatment, so real and pending
stay distinguishable at a glance.

One thing to confirm: the quote says "Alena", the site says "Olena Porokh".
Left exactly as written, since altering a client's words is not ours to do -
but if that is a typo on their side, ask them to reissue it.

## Work page hero - the market squares of Poland

`assets/squares.js`, `assets/squares.css` and `images/squares/`, on `/work/`,
`/pl/realizacje/`, `/uk/roboty/` and `/ru/raboty/`.

Twelve old market squares, one pin each on a map of Poland. A pin opens its
photograph across the hero. The pins are a radio group, so the arrow keys work;
the two round buttons and a sideways swipe do the same. The first photograph,
the map and the credits are plain HTML and stay without scripts. Under reduced
motion the photographs change without the opening.

**Adding a square**, in all four pages: a `.squares-pin` (its position is a
percentage of the map, `--x`/`--y` for the CSS and `data-x`/`data-y` for the
road), a line in `.squares-credits`, and two files in `images/squares/`:
`name.webp`, 1920 px wide, and `name-m.webp`, 900 px wide, for phones. Labels
sit right of the pin; `--l` puts one left and `--b` below, to keep them apart.
Files are cached by name, so replace a photograph under a new name.

**The photographs are other people's work**, from Wikimedia Commons under open
licences. The licences ask for the author, a link and a note of changes, so
keep the credits list in step with the pictures.

The scene the pages had before was the particle orbit. `assets/orbit.js` now
only draws the portrait on the about pages.

## The particle orbit

`assets/orbit.js` plus `images/orbit-scene.webp` (2000x857, 195 KB).

A wide space scene - sun left, Earth and Moon right - rebuilt out of particles
that swirl apart and reassemble, with the scroll driving a camera that travels
from the sun to the Earth.

### The particle model

It follows the ReactBits ParticleImage component, which is what was asked for,
and keeps its vocabulary so the two are comparable:

- colours are **sampled from the image**, never hardcoded
- particles accelerate along a **Perlin noise flow field** that evolves over time
- velocity is retained frame to frame and scaled by `DAMPING`
- each particle has a `LIFESPAN`, then respawns at home with no velocity. That
  constant dying and returning is what reads as "swirl apart and reassemble"
- the pointer transfers momentum within `CURSOR_RADIUS`

Two things are ours rather than theirs: the scroll drives a camera pan, and the
source image stays faintly visible underneath so the sun and Earth remain
readable while everything is moving.

### Measured

| | |
|---|---|
| particles | 28,709 |
| on screen at once | ~8,300 (the rest are culled) |
| frame cost | 4.92ms (budget 16.6ms) |
| drift | avg 131px against a 723px Earth, about 18% |

Two optimisations pay for that density. A **trig lookup table**: cos and sin
were called twice per particle per frame, and the flow field does not need more
than 1024 angular steps. And **off-screen culling**: the camera only shows part
of the scene, so around 20,000 particles sit outside the viewport at any moment
and their physics is skipped entirely. Together they took the frame from 9.70ms
to 4.92ms, which is what made 28,709 particles affordable instead of 5,242.

`NOISE_STRENGTH` is **0.14, tuned rather than guessed**. Drift is meaningful
only relative to the bodies: at 18% of the Earth diameter the scene still reads,
and past roughly 25% it smears. If you change `SAMPLE_W` or `ZOOM` the scene
scale changes with them, so re-measure rather than assuming the number still holds.
### Two implementation notes

**Offsets, not absolute positions.** Each particle stores an offset from its
home rather than a screen coordinate, so the camera can pan without dragging
particles out of formation, and the noise is sampled in scene space so the
currents belong to the scene rather than the viewport.

**No `fillRect`.** Several thousand path calls a frame would be slow. Particles
are written into an `ImageData` buffer as pixels and blitted once with
`putImageData`. Device pixel ratio capped at 1.5.

### Degrades to the photograph

The scene sits on `::before` as an image layer at full strength. `orbit.js`
adds `.is-live` once particles are drawing, which drops it to 20% and fades the
canvas in. No JS, reduced motion, a slow load or a tainted canvas all leave the
hero as the image. The loop stops when the section is off screen or the tab is
hidden.

### Shuffle modes

`shuffle.js` has two, set with `data-shuffle-mode`:

- **`pile`** (default) gathers the cards to the centre of their container,
  tilted, then deals them out in order. Used by the eight process steps and the
  two lists in section 04.
- **`push`** is for a grid that should simply arrive: each card slides up into
  place, one after the next, no stacking and no tilt. Used by the project grids
  on the homepage and `/work/`.

Push mode writes no `z-index`, because the cards arrive in sequence rather than
as a deck, and CSS gives it `overflow: visible` - the clip that keeps a pile
tidy would cut cards off as they enter from below. Nothing moves sideways in
push mode, so that cannot produce a horizontal scrollbar.

Per-element: `data-shuffle-stagger` (95ms on the project grids, so "one by one"
reads clearly on large cards), `data-shuffle-push` (how far below it starts),
plus `data-shuffle-spread` and `-tilt` for pile mode.

### Orbit as a panel

`/estimate/` uses the same scene and particle engine, but as a hero rather than
a journey: `.orbit-track--panel` gives the stage a fixed height and drops the
sticky positioning, and `orbit.js` sees no scroll range so it holds the camera
at `data-orbit-focus` instead of panning.

That page is set to `0.78`, near the Earth - the destination, which suits a page
about what it costs to get there, and stays clear of the gust at 0.9 that
disperses the field at the end of the work page journey.

The reason it is a panel at all: the estimator's job is to get people into the
calculator, and a four-screen scroll in front of it would work against that.

### Using a different scene on a page

Two things must agree, and a third sets the sampling:

```html
<section class="orbit-track orbit-track--panel" data-orbit
         data-orbit-focus="0.78"
         data-orbit-sample="1300"
         style="--orbit-img: url(../images/your-scene.webp);">
  <canvas class="orbit-canvas" data-src="../images/your-scene.webp"></canvas>
```

- `--orbit-img` is the CSS underlay
- `data-src` is what the particle sampler reads
- `data-orbit-sample` is the width it samples at; it is clamped to the image's
  own width, because upscaling cannot invent detail, it only blurs

**Source resolution decides whether this effect works at all.** Particle spacing
on a 1400px hero, measured:

| source | sampled | particles | spacing | result |
|---|---|---|---|---|
| 1200x800 | 1200, step 3 | 55,153 | 3.5px | fine dust |
| 2400x1029 | 1300, step 3 | 28,709 | 3.2px | fine dust |
| 182x148 | 182, step 1 | 19,254 | 7.7px | coarse dot matrix |

Below roughly 1000px wide there is no setting that recovers it, because the
particle grid cannot be finer than the pixels it samples.

### The estimate scene

The price calculators had this scene until December 2026 and are plain dark now.
`/estimate/` used `images/earth-beauty-hero.webp` (2400x1029, 99 KB), the work
page keeps `orbit-scene.webp`. Each page sets its own via `--orbit-img` and the
canvas `data-src`.

It was regenerated from `images/earth-beauty.jpg`, which is 182x148 and could
not drive the effect: at that size the particle grid lands 7.7px apart, a coarse
dot matrix rather than dust, and no setting recovers it. The replacement was
matched to the original by measurement rather than by eye - the reference's
bright areas average rgb(109,136,158) and the new one rgb(99,146,178), the same
cool blue-white, with the bodies right of centre and dark space on the left for
the copy. It yields 17,000 particles at 3.2px spacing.

`data-orbit-focus` is `0.25` here rather than the 0.78 used before. Focus is
where the camera sits in the scene, and since the bodies in this image are
already right of centre, a low value keeps them on the right of the frame with
the copy on clear ground. The original `earth-beauty.jpg` is kept as the
reference it was.

## About page

Three languages, same content: `/about/` (en), `/pl/o-mnie/`, `/uk/pro-mene/`.
All four hreflang alternates on each, plus `x-default` to the English page.

The Polish draft arrived without diacritics; they are restored. Polish written
without ogonki and kreski reads as machine output, which is the opposite of
what this page argues.

### The portrait

Drop a photo at **`images/alena.jpg`** - portrait, 4:5, at least 1000px wide -
and it renders as particles through the same engine as the space scenes, in a
third mode: `data-orbit-zoom="1"` fits the whole frame instead of cropping, and
the fixed focus holds it still, so only the particles move and the cursor pushes
them. It is wired on all three pages.

The photo is in: `images/alena.jpg`, 1200x1500, cropped 4:5 at full height from
the 2400x1792 original so nothing is cut top or bottom.

**The portrait needs its own physics, and this is the part worth understanding.**
Drift is measured in absolute pixels, not as a proportion of the frame. The
default `NOISE_STRENGTH` of 0.14 reads as a gentle current across a 2000px
scene; inside a 420px portrait the same setting moves particles 147px, which is
23% of the frame width - the face stops being a face. Measured:

| noise | drift | % of frame | result |
|---|---|---|---|
| 0.14 (default) | 147px | 23.3% | face destroyed |
| 0.05 | 59px | 9.4% | face destroyed |
| 0.02 | 25px | 4.0% | reads as a face |
| **0.012 (used)** | **15px** | **2.4%** | **reads, clearly alive** |

The pointer needed the same treatment: `data-orbit-cursor` 0.35 and a 90px
radius, against 2.4 and 180px on the scenes. A push tuned for a full-width
scene scatters a portrait the moment the cursor crosses it.

26,175 particles at 4.27ms a frame - cheap, because the buffer is the portrait
frame rather than the whole viewport.

### Still open on this page

- **`[MONTH/YEAR YOU STARTED AEO WORK]`** appears on all three pages. It is the
  one claim on the page that is specific and unverifiable by me.
- **One real number.** You said you had none, so none is invented. The
  attribution paragraph is qualitative on purpose. When a figure exists, it
  belongs in the dark band beside the "since 2020" tiles.
- **`sameAs`** in the Person schema is an empty array with a comment. Add the
  LinkedIn URL when the profile is live; that is what connects the page to a
  real identity for search engines.
- **Client names.** Kept as categories, since written permission is outstanding.

### What the language rollout still needs

Only the About page exists in Polish and Ukrainian. Every other nav link on
those pages goes to the English version, which is normal mid-rollout but should
not stay that way. The next pages worth translating are `/estimate/` and the
Permanent Guru case study, in that order - one converts, the other proves.

## Project brief (`/brief/`)

The long questionnaire, as opposed to the estimator. The estimator answers
"roughly what does this cost"; the brief answers "what do you actually need".

Six sections: website, Google Business Profile, social, content and blog,
automation and measurement, and the practical part (timing, budget, what success
looks like).

**Only name and email are required.** That is deliberate: a brief demanding
twenty answers gets abandoned at question six, while one that accepts whatever
you give it comes back half-filled - still far more than a contact form. The
progress bar counts sections *started*, not completed, for the same reason.

Two questions reveal follow-ups only when they are relevant (`data-reveal`), so
a "no" on the blog hides the "who writes it" question rather than leaving the
reader to work out which ones to skip.

`assets/brief.js` composes the answers into readable prose, not a field dump -
it should be legible on a phone. Multi-line answers keep their indentation, so a
list of pages reads as a list. There is also a **Copy my answers** button, since
someone who has spent ten minutes on this should not lose it to a failed send.

### Where it goes

It posts to the same Apps Script endpoint as the estimator with `form: "brief"`,
and `Code.gs` routes it to a separate **Briefs** tab, created on first use, with
its own columns and its own auto-reply. A brief and an estimate are different
shapes; squeezing the brief into the Leads columns would have lost most of it.

### The services hero

A plain dark sky: twinkling lights (`assets/twinkle.js`) and the holiday
fireworks. The earlier scene with the Earth, the moon and two glowing portals
was removed in December 2026; it is in git history if it is ever wanted back.

## Lists

One system across the site. Before this there were four different markers for
the same kind of content - an em dash that the hyphen sweep turned into a stray
`-`, a `+`, a `✓`, and in one case no marker at all - so identical things looked
different from page to page.

Now a marker means something:

| marker | meaning | used by |
|---|---|---|
| small blue square | a fact, a feature, a description | `.prose`, `.split-card` |
| ✓ | something you receive | `.svc-list`, `.res-includes`, `.stat` |
| number | a step in a sequence | `.queue`, the process cards |

All of them share one alignment: the marker is `flex: none` so it never shrinks,
and sits on the first line's optical centre (`margin-top: .52em`), so a wrapped
line aligns under the **text** rather than under the marker. That hanging indent
is most of what makes a list look deliberate rather than accidental.

The six superseded rules were deleted rather than overridden, so the stylesheet
has one definition per marker instead of four competing ones.

## Favicons

A full set, generated from the mark already in use - a blue "2" on the dark
tile. The wordmark logo is 344x117 and unreadable at 16px, which is why the
mark and not the logo.

| file | purpose |
|---|---|
| `favicon.ico` | 16/32/48 in one container. Browsers request `/favicon.ico` whether or not you link it |
| `favicon.svg` | modern browsers, scales to any size |
| `apple-touch-icon.png` | 180px. iOS requests `/apple-touch-icon.png` by default |
| `icon-192.png`, `icon-512.png` | Android and the manifest |
| `site.webmanifest` | name, theme colour, icons |

Before this the only icon was an SVG data URI in every page head: fine in a
modern browser, but `/favicon.ico` and `/apple-touch-icon.png` both returned
404 on every visit. The data URI is gone; the head is shorter for it.

Regenerate with `esttest/favicon.js` if the mark changes. It checks that the
glyph actually rendered rather than trusting the font resolved.

## Cache-busting images

Give an image that may change a version in its name, such as `cover-v2.webp`.
Replacing an image **in place** leaves everyone who has already visited looking
at the cached old one - GitHub Pages sends `Cache-Control: max-age=600` and
browsers hold it longer than that. Bump the number when the photograph changes
and the URL changes with it.
