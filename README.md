# Clockwork Realm

**Live demo: [clockwork-realm.vishalsharai.com](https://clockwork-realm.vishalsharai.com/)**

![The breach in the Wall](docs/still-10.5.jpg)

## Credits

**Game of Thrones**

- *Game of Thrones* is an HBO series created by David Benioff and D. B. Weiss, based on *A Song of Ice and Fire*
  by George R. R. Martin. The show, its name, its characters and its title sequence belong to HBO.
- The Season 8 main title sequence recreated here was designed by Elastic for HBO (creative director Angus Wall,
  art director Kirk Shintani). The cast and crew names on the credit cards are transcribed from it.
- This is an unofficial fan recreation, made for study. It is not affiliated with or endorsed by HBO or Elastic.

**Music**

- The *Game of Thrones* main title theme is composed by Ramin Djawadi (© HBO). It is not in this repository or the
  live demo, which plays an original synthesized clockwork score instead. To hear the theme locally from your own
  copy of the titles, see [Music](#music).

**This recreation**

- Built in three.js by Vishal Sharai ([x.com/vishalsharai](https://x.com/vishalsharai)). The code is MIT-licensed.

## About

A procedural three.js recreation of the Season 8 *Game of Thrones* opening titles: the astrolabe sun, the broken
Wall, Last Hearth's castle rising out of its spiral, the road south, Winterfell winding up out of the map, the weirwood, the
crypts, King's Landing and the Red Keep's clockwork, the Iron Throne, the title emblem and the closing cards.
113 seconds (the 108 s titles plus a closing credit), looping.
Every mesh and texture is generated in code; the only shipped files are two fonts and the author's logo. No music ships.

## Run

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # static site in dist/
```

## Controls

| Input | Action |
|---|---|
| `Space` | pause / play |
| `←` / `→` | jump 5 s |
| **Sound** button | the title music, kept in step with the timeline (needs `public/audio/theme.m4a`, see below); without it, a synthesized clockwork score. Off until clicked |
| **Place** menu | explore: roam any set freely, frozen fully built (The Wall, Last Hearth, Winterfell, the weirwood, the hall, the crypts, the astrolabe, King's Landing, the Red Keep, the clockwork, the throne room). Drag to move, right-drag to turn, wheel or pinch to zoom, `WASD`. "Watch the titles" returns to the sequence |
| `?explore=Winterfell` | open straight into explore mode at a place |
| `?t=64` | start at a second |
| `?cam=hero` | start on a named moment (`hero`, `wall`, `lasthearth`, `spiral`, `road`, `winterfell`, `weirwood`, `gate`, `hall`, `crypt`, `kingslanding`, `klrise`, `mechanism`, `throne`, `thronehall`, `title`…) |
| `?hud=0` | hide credits and UI (for recordings) |
| `?pr=1` | cap the pixel ratio (default: device, max 2) |

## What's in it

| Time | Shot | Built from |
|---|---|---|
| 0–5 s | Astrolabe sun | carved bands with ~50 sculpted gold beasts wrapped onto their curve, iron sunburst plate, copper rings, glow and rays |
| 5–14 s | The Wall | ~7,000 instanced slabs stacked into a ridge (triangular in section, so the broken ends read as stepped peaks) rise out of the map and break; the camera rounds a broken end; the camera backs away south along the ice trail and over Last Hearth |
| 14–20 s | Last Hearth | 37k instanced map tiles, a trail flipping to glossy ice; after the cut at 16.6 s the castle rises out of a spiral pit as its 24 fine round terraces wind back up into the mound |
| 20–30 s | The road south, Winterfell | terraced contour steps engraved with dark contour grooves (flat ribbons with real width, so they survive supersampling), 30k instanced snowy pines, rivers; a clockwork Winterfell rebuilt to the plan read off the reference frames (walled compound with the tiered half-round, the ribbed dome and spoked gear tower, inset-roofed blocks, the walkway to the open godswood) winds up out of the tiles |
| 30–36 s | Weirwood | after the cut at 29.9 s the weirwood grows from a bare sapling to a recursive tree, then ~2k leaves unfold; carved face |
| 36–53.5 s | Gate, hall, crypts | stepped arch portal, hall under turning ceiling gears, torchlit crypt with seated statues |
| 53.5–59 s | Astrolabe again | two shots, cut at 56.3 s |
| 59–71.75 s | King's Landing | sea, a walled city of 8,000 rising houses, gate towers with a gatehouse, and the Red Keep rebuilt to the reference frame (base block with ring-gears, the long pitched-roof hall ringed by gold-tipped pinnacles, the tall finial tower, the domed drum, the square keep with its ring-gear, gold-capped curtain towers) |
| 71.75–76.85 s | Red Keep mechanism | gears, drums, a four-point star, a tunnel of counter-rotating ring gears |
| 76.85–92.6 s | Throne room | stained-glass window, wall gears, an Iron Throne of ~100 instanced swords (blade fan, sword armrests, A-frame legs), light shafts |
| 92.6–100.7 s | Title | close on the crossing bands; they draw back into the sun as the emblem swings in tilted and levels, four free-standing bronze beasts (round in section, engraved) |
| 100.7–113 s | Closing cards | "Written for television by", "Directed by" on black, then this build's credit: "Built in ThreeJS by", the Vishal Sharai lockup and x.com/vishalsharai (a link on the site) |

Files: `src/main.js` (renderer, camera motion blur, depth of field, bloom, grade, timeline playback), `src/timeline.js`
(every camera key, grade key, cut and credit, timed against the reference), `src/sets/*.js` (one file per set),
`src/kit.js` (gears, towers, pines, swords, arches, terraces), `src/heraldry.js` (dragon, lion rampant, direwolf, stag
and kraken, plus the credit devices: bear, spider, butterfly, ship, hammer, hound, sun, bow, raven, paw, spear, chain,
swords, rose, quatrefoil, flame. The beasts are inflated into 3D: every point gets a circular cross-section from its
distance to the outline and the local half-width, z = sqrt(d(2W - d)), so each limb is a round tube sized to its width,
with the engraved lines cut in as grooves, and a skin of overlapping scales over it as a bump map (chased-metal
detail that catches the light); one-sided on the bands, mirrored front and back for the title figures),
`src/tex.js`
(canvas textures), `src/audio.js`.

Look: the map lies on the inside of a sphere, as in the reference: every map material bends upward with horizontal
distance from the camera, so distant land curves up into the sky (and Last Hearth shows through the breach in the
Wall). Then a velocity-buffer camera motion blur (180° shutter at 24 fps, reprojected from depth; strengthened over the
North, and most on the spinning spiral, to the streaking the reference shows, which raised per-frame SSIM on every
North second sampled), depth of field for the
miniature look, bloom on real light sources, ACES tone mapping, and per-shot grade keys (exposure and saturation)
matched to the reference frame by frame. Towers and walls carry carved geometry (battered plinths, corbels under the
parapets, framed windows, corner pilasters, buttresses, roof finials), and walls, towers and the city's houses use
world-space triplanar facades (masonry, string courses, arched windows, a few lit at night in King's Landing), so the detail keeps one scale
on every mesh. Every cut sits where the reference cuts (found with ffmpeg scene detection and the per-frame
brightness curve): three whip-pans (the camera rushes into the cut under heavy motion blur), seven hard cuts, one
partial dip and two dips to black.

## Music

The original title music is not in the repository (it is HBO's copyright; license it before publishing the site).
A cover version does not get around this: a cover is a new recording of the same composition, so publishing it with
video still needs a sync license for Ramin Djawadi's composition (plus permission for the cover's own recording).
For a public site, either license the theme, or use an original track with a clear license (a commissioned piece,
or a royalty-free epic orchestral track whose license covers web use), or the synthesized score built in here.
To hear it locally, extract it from your copy of the titles; Vite then serves it and the Sound button plays it in sync:

```bash
mkdir -p public/audio && ffmpeg -i original.mp4 -t 108 -vn -c:a copy public/audio/theme.m4a
```

## Recording

```bash
npm run record                                  # recording/recreation.mp4, 1920×1080 @ 30 fps, 108 s
node scripts/record.mjs --ref path/to/original.mp4  # also recording/side-by-side.mp4 (render | reference)
```

Every frame is seeked and captured, not played, so the video is smooth whatever the GPU manages in real time. Frames
render at 2× the output resolution (3840×2160) and are downsampled, for clean edges and fine texture (`--ss 1` for a
quick draft, `--size` for other resolutions). When `public/audio/theme.m4a` exists, the music goes into both videos.
`recording/` is git-ignored (the side-by-side contains the reference footage).

## How it was checked

Built with the [world-taste](https://github.com/StarKnightt/world-taste) process: a declared direction, per-shot
references, then render, compare and fix rounds.

- `refs/<shot>/t<seconds>.jpg`: frames from the supplied video, one folder per shot (reference only: git-ignored,
  never in `dist/`; see `refs/CREDITS.md`).
- `npm run compare` seeks the timeline to every reference second and writes `compare/sheet-*.jpg` (render left,
  reference right). `node scripts/compare.mjs --stills 10.5,97` writes 1080p stills to `docs/`.
- `python3 scripts/measure.py` prints each shot's luminance and saturation against its reference. All 33 shots are
  within ±0.06 luminance and ±0.12 saturation.
- `python3 scripts/structure.py` prints a structural comparison per shot: SSIM (640×360 greyscale) and the ratio of
  edge detail (render vs reference). It caught a mistimed cut (the Red Keep holds until 71.9 s), mis-staged cameras
  (Last Hearth seen looking back north at the breach; the mechanism on a lit workbench seen from above, its star lying
  flat over a vertical shaft; the hall shot low past a balustrade), a missing look (the map curving up into the sky
  on the inside of a sphere), and shots where depth of field or flat fill light was erasing detail. The median shot
  now carries ×1.07 the reference’s edge detail. Mean SSIM is about 0.40: the rebuild is procedural, so fine texture never matches pixel for pixel, and SSIM is used to find composition and timing errors.
- `python3 scripts/framecheck.py path/to/original.mp4` compares the recording with the reference on every frame
  (30 fps, 3,240 frames): per-frame SSIM, how well the two brightness curves track, and glitches (brightness jumps
  the reference does not have, black frames it does not have, frozen runs). It found cuts up to a second off the
  reference's, hard cuts played as continuous moves, a dip to black where the reference has none, and the title bands
  sweeping through the camera (and the camera grazing a band's radius in the title close-up), and depth of field
  focused past Last Hearth. Now, on the 1080p recording against the supplied video (0 to 107 s; after that the
  reference shows an HBO promo poster): brightness curves correlate at 0.95, no brightness jumps the reference lacks,
  no stray black frames, mean per-frame SSIM 0.48 (median 0.46, lowest tenth of frames 0.32, no second below 0.29).
  The only frozen runs are the two closing cards, which hold still in the reference too.
- `node scripts/matchmove.mjs --ref path/to/original.mp4 [--add 14.5,28] [--write]` refines every camera key against
  the reference (`--add` first inserts keys at weak moments, seeded from the current path; `--write` patches
  `src/timeline.js`): it nudges
  each key's position, look target and field of view, renders that exact frame and keeps a change only when SSIM
  against the reference frame rises (it never drops a camera below 60% of its height). Two passes over all 66 keys
  raised their mean SSIM from 0.42 to 0.50; the few keys it drove into terrain or props (it scores key frames, not the
  path between them) were moved clear by hand, checked with the frame-by-frame run. Six keys added at the weakest
  seconds (14.5, 15.2, 28, 29.1, 55, 61.6 s) lifted the lowest second from 0.26 to 0.29.
- `node scripts/skin-check.mjs <prefix>` then `python3 scripts/skin-check.py <prefix>` render the beasts with and
  without their scale skin and measure fine surface detail (mean high-pass contrast inside each beast): ×1.29 on a
  title figure, ×1.15 and ×1.08 on the band beasts. Edge-pixel counts do not move, since the skin adds shading, not
  silhouettes, and depth of field softens the bands.
- `node scripts/explore-check.mjs <prefix>` drives explore mode (pan, turn, zoom, keys, every place, back to the
  titles, sound) and fails loudly on any page error.
- `window.__clock.seek(t)`, `window.__post.pause()` and `window.__post.dofPass()` in devtools freeze a frame and
  expose the lens pass for this kind of diagnosis.

Deliberate departures from the skill's defaults, because the reference uses them: depth of field (the miniature
tilt-shift look), camera motion blur, a light vignette, and night instead of daylight on the map.

## Still different from the reference, and why

- The reference models are hand-sculpted by artists and no model files ship here, so everything is generated: the
  beasts are inflated from 2D silhouettes (round limbs and bodies, engraved detail and a scaled skin, but no sculpted
  musculature or faces), and the castles are assembled from procedural parts traced from the reference frames, so
  they follow the reference's forms and layout rather than reproducing its exact buildings. This is also why
  pixel-level SSIM stays around 0.4 to 0.45 even where composition, timing and tone match: no procedural surface
  matches hand-made texture pixel for pixel.
- The theme music is HBO's copyright, so it is not in the repository: it plays when you extract it locally (see
  Music); without it the Sound button plays a synthesized clockwork score.
- The credit cards are transcribed from the reference (names, roles, positions, timing), each with its own device
  drawn here (the reference's exact icons were not copied). Edit `CREDITS` in `src/timeline.js`. There is no HBO logo.

## License and third-party credits

The code is MIT-licensed (`LICENSE`). That covers this code only: Game of Thrones, its title, the title
sequence's design and its music belong to HBO (see [Credits](#credits)), and the lockup is Vishal Sharai's mark.


- three.js (MIT). Cinzel and Uncial Antiqua fonts (SIL Open Font License), self-hosted from Google Fonts.
- The lockup (`public/brand/vs-lockup.svg`) is Vishal Sharai's mark, from the portfolio repo's `develop` branch (`src/assets/brand/identity/lockup-static.svg`), recoloured to the credits' gold.
- Look and timing studied from the user-supplied Season 8 title sequence (© HBO), used for reference only.
