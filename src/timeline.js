// The sequence, shot by shot, timed against the reference video (seconds).
// keys: [time, cameraPosition, lookAt, fov?, roll?] — interpolated with a time-aware Hermite spline.

const ENV = {
  astro: { bg: 0x6c5d4b, fog: [0x7a6a56, 0.004], exposure: 0.9, envI: 0.5, bloom: [0.7, 0.6, 1.0], aperture: 0.024, maxBlur: 0.012 },
  north: { motionBlur: 2.4, curve: 0.0008, fog: [0x2e3238, 0.0036], exposure: 1.0, envI: 0.45, bloom: [0.3, 0.5, 1.1], aperture: 0.015, maxBlur: 0.01 },
  wf: { bg: 0x0a0908, fog: [0x121010, 0.032], exposure: 1.1, envI: 0.08, bloom: [0.6, 0.45, 0.95], aperture: 0.022, maxBlur: 0.011 },
  south: { motionBlur: 1, curve: 0.0009, fog: [0x222124, 0.005], exposure: 0.95, envI: 0.5, bloom: [0.3, 0.5, 1.1], aperture: 0.008, maxBlur: 0.011 },
  mech: { motionBlur: 1, bg: 0x0b0806, fog: [0x0e0a08, 0.03], exposure: 0.85, envI: 0.15, bloom: [0.45, 0.5, 1.0], aperture: 0.018, maxBlur: 0.014 },
  throne: { bg: 0x0d0907, fog: [0x1c130e, 0.012], exposure: 1.0, envI: 0.1, bloom: [0.35, 0.4, 1.05], aperture: 0.02, maxBlur: 0.011 },
};

export const SHOTS = [
  { name: 'astrolabe', set: 'astro', t0: 0, t1: 5.1, grade: [[0, 1.35, 1], [1.0, 1.35, 1], [1.6, 1.15, 1], [2.4, 0.8, 0.9], [3.0, 0.75, 0.8], [3.6, 0.78, 0.65], [4.2, 0.65, 0.65], [4.6, 0.42, 0.65], [4.9, 0.22, 0.65], [5.1, 0.12, 0.65]],
    keys: [
    [0.0, [2.1, 0.2, 26.7], [0, 0.6, -6.6], 39], [2.0, [4.4, 1.2, 23.4], [-3.3, -2.9, -4.4], 44],
    [3.6, [1, 7.3, 37.6], [-2.9, 5.1, -6.2], 48], [5.1, [4, 12, 44], [0, -3, 0], 44]] },
  // the Wall rises, breaks; the camera backs away south along the ice trail, over Last Hearth (cut at 16.56)
  { name: 'north', set: 'north', t0: 5.1, t1: 16.56, blur: [[13.4, 1], [13.8, 0.3], [14.8, 0.3], [15.4, 1]], // the swing over Last Hearth lands sharp, as in the reference
    focus: [[13.6, 1], [14.0, 0.63], [16.56, 0.64]], // keep Last Hearth sharp while the frame reaches past it to the Wall
    grade: [[5.1, 0.09, 1.4], [6.0, 0.15, 1.6], [7.0, 0.2, 1.3], [7.4, 0.28, 1.15], [7.6, 0.31, 1.0], [8.0, 0.52, 0.8], [8.4, 0.54, 0.7], [8.8, 0.61, 0.65], [9.2, 0.5, 0.7], [9.5, 0.19, 0.8], [9.8, 0.22, 0.9], [10.2, 0.35, 1], [10.5, 0.39, 1], [12.5, 0.6, 1], [13.6, 0.56, 1], [14, 0.45, 1], [15.5, 0.47, 1], [16.56, 0.47, 1]],
    keys: [
    [5.1, [-9.3, 125.6, -102.2], [6.3, -25.7, -182.5], 35.5], [6.6, [-18.3, 74.7, -106.3], [0, 4.8, -143.2], 43.5],
    [8.0, [-6.7, 3.5, -128.3], [12.7, 17.7, -137.3], 58.5], [8.8, [-5.6, 3.9, -139.6], [9.7, 16, -140], 56.5], [9.2, [-3, 5, -132.9], [9.5, 15.5, -138.6], 55], [9.6, [11.2, 5, -108], [2, 1.8, -143.2], 40], // round to the Wall's broken end, seen end-on as a peak, then out to the south
    [11.0, [12.4, 4.8, -96.1], [2, -5.1, -145.9], 45], [12.2, [24.4, 4.5, -71.2], [5.6, 4.3, -145.3], 46.5], [13.2, [19.1, 4.6, -64], [0.5, -3.4, -154.9], 45.3],
    [13.6, [35.3, 25, -44.1], [2.7, 2.6, -144.6], 40], [14.0, [40.6, 39.4, -1.4], [16.1, 7.3, -78], 44], [14.5, [37.2, 46.1, 24.6], [26, 23.4, -89.5], 45], [15.2, [59.1, 49.2, 36], [26.6, 27.3, -104.2], 45.5], [15.6, [52.1, 50, 42.3], [24, 11, -92], 45.5],
    [16.56, [46, 52, 28], [22, 0, -98], 44]] }, // looking past Last Hearth to the broken Wall at the top of frame
  // Last Hearth's pit winds back up into a mound carrying the castle; the road south; Winterfell from above (cut at 29.86)
  { name: 'spiral', set: 'north', t0: 16.56, t1: 29.86, env: { motionBlur: 3.0 }, grade: [[16.56, 0.46, 1], [17, 0.46, 1], [18.6, 0.47, 0.85], [19.5, 0.66, 0.7], [20.5, 0.68, 0.5], [21.5, 0.57, 0.45], [22.5, 1.0, 0.55], [23, 1.1, 0.6], [23.5, 0.95, 0.6], [24, 0.8, 0.6], [24.6, 0.76, 0.6], [25, 0.62, 0.6], [25.4, 0.6, 0.6], [25.8, 0.55, 0.6], [26.4, 0.62, 0.6], [26.8, 0.46, 0.6], [27.2, 0.44, 0.6], [27.6, 0.55, 0.6], [28.5, 0.5, 0.6], [29.86, 0.44, 0.55]],
    keys: [
    [16.56, [44.6, 111.5, -55], [31.3, -43.6, -39.3], 40.8, 0], [17.6, [39.7, 83.4, -61.4], [34, -36.1, -56.4], 34, 0.7],
    [18.4, [34, 44, -78], [30.1, 11.9, -45], 42, 0.4], // the view turns with the winding pit, as in the reference
    [19.9, [12.3, 9.3, -15.7], [6.8, 2, 20], 47], [21.0, [-4.9, 3, 2.7], [-6, 5.6, 40], 57.3],
    [23.0, [1, 2.2, 50], [5.4, 8.1, 90.6], 56.5], [25.0, [-1.2, 2.2, 109.8], [-13, 8.1, 156], 56],
    [26.6, [4.1, 6.2, 138.4], [-14.1, 5.2, 185.7], 49], [27.6, [-6.8, 16, 170], [-12, 3.1, 192.1], 50.5], [28, [-11.7, 27.7, 161], [-11.7, -3.6, 194.8], 45.2], [28.4, [-14.6, 36, 152], [-11.6, -9.1, 196.3], 45], [29.1, [-13.5, 32.6, 153.6], [-12.2, -11.1, 194.9], 42.8], // skim low past the buildings, then crane up
    [29.86, [-12, 32, 156], [-13, 0, 193], 42]] }, // the reference's lower, closer three-quarter view of Winterfell
  // the godswood: the weirwood grows bare, then leafs
  { name: 'weirwood', set: 'north', t0: 29.86, t1: 36, env: { motionBlur: 0.8 }, grade: [[29.86, 0.44, 0.55], [32, 0.34, 0.6], [34.5, 0.38, 0.8], [36, 0.38, 0.8]],
    keys: [
    [29.86, [-46.4, 11.4, 168], [-31.6, 2.5, 186], 42], [31.2, [-41, 8, 173.5], [-30.3, 3.2, 184.4], 44],
    [33.0, [-36.7, 3.1, 181.8], [-32.1, 3.6, 186.2], 46], [34.8, [-35.7, 1.7, 188.4], [-31.6, 5.3, 186], 50],
    [36.0, [-35.6, 1.4, 188.9], [-31.6, 5.6, 186], 52]] },
  { name: 'gatehall', set: 'wf', t0: 36, t1: 47.1, grade: [[36, 1, 1], [40, 1, 1], [42, 0.6, 1.1], [44, 0.5, 0.95], [47.45, 0.5, 1.3]],
    keys: [
    [36.0, [0, 3.1, -30.9], [0, -1.4, 0], 51.5], [38.0, [1.2, 5.6, -21.2], [1.2, 9.9, -4.3], 53],
    [40.0, [1.6, 5.5, -5.3], [0, 5.6, 6.2], 50], [41.5, [0, 9.6, 2.7], [-4.1, 2.1, 28.9], 58],
    [43.5, [-0.6, 7.6, 14.6], [2.2, 2.7, 38.9], 61], [45.5, [2, 6.4, 25.1], [3, 0.3, 64], 50], [47.45, [0, 5, 44], [0, 5, 63], 55]] },
  { name: 'crypt', set: 'wf', t0: 47.1, t1: 53.5, grade: [[47.1, 0.3, 0.55], [48, 0.27, 0.55], [50.5, 0.38, 1.2], [53.5, 0.38, 1.2]],
    keys: [
    [47.1, [-4.9, 2.4, 68.5], [3.9, -2, 97.4], 55], [50.0, [2.8, 0.3, 82.6], [3, -1.6, 121.9], 52.8],
    [52.5, [0, 5.1, 98], [5.9, -0.4, 135.8], 56.5], [54.0, [0, 3.2, 106], [0, 3.0, 150], 55]] },
  { name: 'astrolabe2', set: 'astro', t0: 53.5, t1: 56.31, grade: [[53.5, 2.0, 1], [54.0, 1.2, 1.1], [54.5, 0.6, 1.25], [55.5, 0.8, 1.1], [56.31, 1.2, 1]],
    keys: [
    [53.5, [-0.6, -0.4, 24.5], [0, 0.5, -2], 36], [55, [-3.2, -1.7, 23], [0, 0.4, -0.9], 32], [56.31, [-1.0, 0.2, 27], [0, 0.3, 0], 37]] },
  { name: 'astrolabe3', set: 'astro', t0: 56.31, t1: 58.8, grade: [[56.31, 0.5, 1], [58.8, 0.5, 1]],
    keys: [
    [56.31, [0.1, 6.2, 34], [-1.4, -1.4, -4.3], 39.5], [58.8, [-3, 9, 46], [0, -3, 0], 44]] },
  { name: 'kingslanding', set: 'south', t0: 58.8, t1: 71.75, grade: [[58.8, 0.2, 0.5], [60.2, 0.4, 0.5], [61, 0.49, 0.5], [62.4, 0.45, 0.75], [64.5, 0.27, 0.78], [68.5, 0.47, 0.7], [71.9, 0.47, 0.75]],
    keys: [
    [58.8, [-9.5, 106.7, 10.7], [12.6, 25, -7.3], 34.8], [61.0, [-14.1, 66.2, 38.2], [-4.1, 0, 2], 47.5], [61.6, [-13.7, 36.2, 34.3], [-13.1, 7.2, 2.6], 44.3],
    [62.4, [-18.6, 5.9, 21.1], [-14.2, 6, 10.2], 47], [64.0, [-14.2, 2.1, 18.2], [-9.6, 10.9, 9.9], 58], [65.0, [-16.3, 0.9, 19], [-13.1, 10.2, 7.8], 62],
    [65.8, [-16.9, 7, 21], [7.4, 7.1, 0.7], 45], [67.2, [-6.8, 5.9, 31.6], [11, 4, -8.3], 47],
    [69.0, [4, 2.1, 21.6], [13.9, 3.7, -4.7], 44], [70.6, [3.8, 1.8, 24.4], [2.3, 10.1, -6], 40], [71.9, [2.5, 4.8, 20], [4, 5, -6], 40]] },
  { name: 'mechanism', set: 'mech', t0: 71.75, t1: 76.85, up: [0, 0, -1], grade: [[71.75, 1, 0.68], [72.6, 1, 0.68], [74.0, 0.8, 0.72], [74.8, 0.45, 0.8], [75.3, 0.16, 0.8], [75.85, 0.16, 0.85], [76.0, 0.3, 0.9], [76.85, 0.3, 1]],
    keys: [
    [71.75, [0, 12, 3.3], [0, 0, -0.4], 45], [73.0, [0.5, 9.4, 3.5], [2.3, 1.7, 0.2], 40.5],
    [74.2, [1.4, 8.1, 4.2], [2.7, 0.8, 0.8], 43, 0], [75.3, [2.4, 3.6, 2.7], [2.4, -5, 2.4], 54, 0.3], [76.0, [2.4, 1, 2.45], [1.7, -7.6, 3.1], 55, 0.6],
    [77.0, [2.4, -22, 2.42], [2.4, -40, 2.4], 60, 1.8]] },
  { name: 'thronegears', set: 'throne', t0: 76.85, t1: 84.15, grade: [[76.85, 0.38, 1], [78, 0.38, 1], [82, 1, 0.55], [84.15, 1, 0.55]],
    keys: [
    [76.85, [12.6, 4.5, 12.2], [-0.1, 0.7, -2], 59.8], [79.5, [2.6, 4.5, 13.9], [2.9, 1.1, -5.6], 46.5],
    [81.5, [-1.2, 1.8, 11], [0, 2.5, -1.9], 46], [84.15, [0, 2.8, 8.2], [0, 3.8, -3], 46]] },
  { name: 'thronehall', set: 'throne', t0: 84.15, t1: 92.63, env: { focusMul: 0.62 }, grade: [[84.15, 0.45, 1], [84.85, 0.5, 1], [85.0, 1.9, 1], [85.5, 2.0, 1], [86.0, 1.4, 1], [89.5, 0.7, 0.65], [90.0, 1.1, 0.68], [92.63, 1.45, 0.68]],
    keys: [
    [84.15, [4.3, 3.8, 82], [1.9, 3.2, -4.5], 40.6], [86.5, [0, 1.1, 58], [0, 7, -12], 45],
    [89.0, [0, 1.5, 21.8], [0, 5.5, -12], 45], [91.5, [-1.4, 2.7, 10.3], [0.5, 7.2, -10.1], 42], [93.6, [0, 2.2, 8], [0, 7.6, -12], 45]] },
  // close on the crossing bands, the emblem swings in tilted and levels, then a slow pull back
  { name: 'title', set: 'astro', t0: 92.63, t1: 113, env: { exposure: 0.8 }, grade: [[92.63, 1.25, 1], [93.1, 1.6, 1], [93.8, 1.55, 1], [94.0, 2.4, 1], [94.4, 3.2, 1], [94.8, 3.2, 1.3], [95.0, 2.8, 1.35], [95.2, 2.4, 1.3], [95.4, 1.1, 1], [95.6, 0.6, 1], [96.0, 0.52, 1], [96.4, 0.7, 1], [97, 1, 1], [102, 1, 1]],
    keys: [
    [92.63, [3.9, -2.6, 25.6], [2.2, -4.9, 0.3], 35.3], [94.6, [-0.1, -0.5, 23.8], [0.2, 1, 3], 26], // outside the bands (A r17.5, B r20.5): a long lens, not a grazing camera
    [96.3, [-0.1, 0.4, 27.1], [1.7, 2.3, 7.2], 45.3], [97.5, [0.7, 2.7, 23.5], [0, 0.2, 5.7], 40], [102, [0, 0.2, 24], [0, 0.2, 3], 40]] },
];
for (const s of SHOTS) s.env = { ...ENV[s.set], ...s.env };

export const END = 113;
export const TITLE_OUT = [100.74, 100.8]; // the title cuts to black, then the last two cards
// whip-pans instead of dips at these cuts: [centre, half-width, push distance]
export const WHIPS = [[47.1, 0.34, 6], [71.75, 0.22, 6], [84.15, 0.3, 4]];
// dips at the cuts: [centre, half-width, depth (1 = black)]; the other cuts are hard, as in the reference
export const FADES = [[36.1, 0.4, 0.55], [53.5, 0.3, 1], [58.6, 0.35, 1]];

// Named moments for the browser check (world-taste hook) and ?cam=<name>
export const CAMERAS = {
  hero: 10.5, astrolabe: 1.5, north: 6, wall: 8.5, lasthearth: 14, spiral: 17, road: 21, winterfell: 28.5, weirwood: 32,
  gate: 38, hall: 44, crypt: 48, astrolabe2: 54.5, kingslanding: 61, klrise: 64.5, mechanism: 72.6, throne: 82, thronehall: 85.5, title: 97, motion: 15.5,
};

// The credit cards as they appear in the reference: [start, end, x%, y%, lines], each line [sigil, role, name, indent%].
// x 'c' centres a card (the black cards after the title). Sigils are the devices drawn in src/heraldry.js.
export const CREDITS = [
  [4.0, 6.6, 54, 64, [['lion', '', 'Peter Dinklage', 0]]],
  [6.6, 9.0, 12, 64, [['lion', '', 'Nikolaj Coster-Waldau', 0]]],
  [9.0, 11.0, 18, 80, [['lion', '', 'Lena Headey', 0]]],
  [11.0, 13.2, 55, 83, [['dragon', '', 'Emilia Clarke', 0]]],
  [13.4, 15.8, 12, 26, [['wolf', '', 'Kit Harington', 0]]],
  [15.8, 18.0, 59, 83, [['wolf', '', 'Sophie Turner', 0]]],
  [18.0, 20.4, 12, 31, [['wolf', '', 'Maisie Williams', 0]]],
  [20.6, 22.8, 50, 83, [['ship', '', 'Liam Cunningham', 0]]],
  [22.9, 25.2, 15, 81, [['butterfly', '', 'Nathalie Emmanuel', 0]]],
  [25.4, 27.6, 11, 33, [['kraken', '', 'Alfie Allen', 0], ['bow', '', 'John Bradley', 6], ['raven', '', 'Isaac Hempstead Wright', 1]]],
  [27.7, 30.0, 47, 15, [['sun', '', 'Gwendoline Christie', 0], ['spider', '', 'Conleth Hill', 11]]],
  [30.1, 32.4, 52, 15, [['hound', '', 'Rory McCann', 0], ['chain', '', 'Jerome Flynn', 8]]],
  [32.6, 35.4, 53, 69, [['paw', '', 'Kristofer Hivju', 0], ['hammer', '', 'Joe Dempsie', 6], ['spear', '', 'Jacob Anderson', 1]]],
  [35.6, 37.6, 18, 81, [['bear', 'with', 'Iain Glen', 0]]],
  [37.8, 39.9, 18, 27, [['quatrefoil', 'casting by', 'Nina Gold', 0], [null, '', 'Robert Sterne', 3]]],
  [40.0, 42.0, 47, 18, [['sun', 'visual effects supervisor', 'Stefen Fangmeier', 0], ['flame', 'visual effects producer', 'Steve Kullback', 7]]],
  [42.2, 44.3, 16, 34, [['rose', 'costume designer', 'Michele Clapton', 0]]],
  [44.5, 46.8, 12.5, 81, [['quatrefoil', 'music by', 'Ramin Djawadi', 0]]],
  [47.0, 49.6, 57, 66, [['swords', 'editor', 'Crispin Green', 0]]],
  [49.8, 51.9, 12, 76, [['rose', 'production designer', 'Deborah Riley', 0]]],
  [52.0, 54.0, 58, 66, [['raven', 'director of photography', 'David Franco', 0]]],
  [55.4, 57.6, 12.5, 19, [['flame', 'producers', 'Duncan Muggoch', 0], ['rose', '', 'Lisa McAtackney', 5.5]]],
  [57.8, 59.6, 12, 67, [['swords', 'producer', 'Greg Spence', 0]]],
  [60.4, 62.6, 16, 81, [['sun', 'producer', 'Chris Newman', 0]]],
  [62.8, 64.8, 12.5, 70, [['quatrefoil', 'co-executive producer', 'Bryan Cogman', 0]]],
  [64.9, 66.9, 49, 66, [['raven', 'co-executive producer', 'George R. R. Martin', 0]]],
  [67.0, 69.0, 12, 24, [['quatrefoil', 'co-executive producer', 'Guymon Casady', 0]]],
  [69.1, 71.2, 50, 81, [['swords', 'co-executive producer', 'Vince Gerardis', 0]]],
  [71.4, 73.6, 12, 77, [['flame', 'executive producers', 'David Nutter', 0], ['swords', '', 'Miguel Sapochnik', 5]]],
  [73.8, 75.8, 11, 74, [['sun', 'executive producer', 'Frank Doelger', 0]]],
  [76.2, 78.5, 43, 79, [['rose', 'executive producer', 'Bernadette Caulfield', 0]]],
  [78.6, 80.3, 12, 80, [['quatrefoil', 'executive producer', 'Carolyn Strauss', 0]]],
  [80.4, 83.0, 37, 70, [['wolf', 'executive producers', 'David Benioff', 0], ['lion', '', 'D. B. Weiss', 6]]],
  [85.6, 88.6, 22, 76, [[null, 'based on', 'A Song of Ice and Fire', 0], [null, '', 'by George R. R. Martin', 6]]],
  [89.4, 92.6, 21, 86, [['dragon', 'created by', 'David Benioff & D. B. Weiss', 0]]],
  [101.6, 104.4, 'c', 47, [[null, 'written for television by', 'Dave Hill', 0]]],
  [104.8, 107.6, 'c', 47, [[null, 'directed by', 'David Nutter', 0]]],
  [108.0, 112.6, 'c', 41, [['/brand/vs-lockup.svg', 'built in threejs by', 'x.com/vishalsharai', 0]]], // this recreation's credit: role, logo, link
];
