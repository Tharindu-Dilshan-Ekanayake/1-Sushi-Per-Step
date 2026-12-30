# +1 Sushi Per Step: project rules

Push a sushi roll over a field of rice: every step makes it bigger. Throw it down the track, customers eat
it, and it pays Cash by how far it flew. Buy better rice, train Power at the gym, hatch pets, rebirth.
Built to match the reference video in `reference/` (local only, never committed), with our own name and
art. React Three Fiber + three.js client (`client/`), Colyseus server (`server/`), shared game rules
(`shared/`). No physics engine. (The repo was +1 Centipede Legs before; that game is in the git history.)

## The goal

**The game must look good and run without lag on low-end PCs and low-end phones.** Every
change is judged against that first. Priority: performance, then gameplay, then visuals.

Design for these devices, not for the development machine:

- **Phone:** budget Android, 2-3 GB RAM, weak GPU, 4G connection.
- **PC:** integrated graphics, 2-4 cores, 4 GB RAM, no graphics card.

Target 60 FPS on both, and never a steady drop below 45.

## Budgets

Limits are with a **full room of 10 players** in the lobby, the heaviest place: big sushi, three pets and
a hat each. "Now" was measured on 2026-12-29, in brackets with the heaviest outfits the game lets anyone wear.

| Metric                               | LOW limit | LOW now                           | MEDIUM / HIGH limit | MEDIUM / HIGH now         |
|--------------------------------------|-----------|-----------------------------------|---------------------|---------------------------|
| Draw calls                           | 80        | 38                                | 150                 | 46 / 67                   |
| Triangles on screen                  | 100k      | 33k (64k)                         | 300k                | 39k (88k) / 66k (164k)    |
| Largest texture side                 | 512 px    | 512 px                            | 1024 px             | 1024 px                   |
| Texture memory                       | 64 MB     | 5.6 MB                            | 128 MB              | 22 / 30 MB                |
| Download before playable             | 5 MB      | 0.43 MB, SDK and avatars excluded | 10 MB               | same                      |
| Time to playable (4G, 4x slower CPU) | 5 s       | 2.8 s                             | -                   | -                         |

- A throw down the whole track costs less than the lobby: 21 calls and 27k triangles on LOW.
- The film of a PERFECT throw, room full: 35 calls and 28k triangles on LOW, 35 / 51 calls and 33k / 57k on MEDIUM / HIGH.
- **Real players' outfits are the unknown.** `itemTriangles` caps one worn item and `avatarTriangles` a
  whole player (`quality.js`); what doesn't fit isn't worn. Never take those caps away.
- On a weak GPU the cost is pixels, not triangles: a cheaper shader or less overdraw helps
  more than a simpler shape.
- If a feature breaks a limit, simplify or remove the feature. Don't raise the limit.
- When a change moves a "Now" number, update it here.

## Looking good on LOW

Build and approve every visual on LOW first, then add extras for MEDIUM and HIGH. LOW must
look finished, not like something is missing. Use the cheap techniques already here:

- **Studs are round, everywhere.** In the world `toyStud` in `client/src/game/materials.js` draws them in the
  shader (no texture, no triangles); in the HUD it's the `--studs` picture in `index.css`. Never square ones.
- **Surface detail:** the `STYLE` patterns in `materials.js`. Add a style before adding a texture.
- **Rice** (`game/rice/`): one small texture of grains, tinted by each rice's three colours (`RICES` in
  `balance.js`), used by the field, every sushi and the bowls in the shop. `Rolls.jsx` draws every sushi there
  is in one draw call. `RiceField.jsx` is one plane; the tracks rolled bare are a small mask that heals.
- **A push at the gym** (`push` in `poses.js`, `Gym.jsx`): one step for each Power tick (`TRAIN_INTERVAL`). `avatar.shove` moves
  the body, the cart and its wheels together.
- **Players** (`game/avatar/`): the Bloxity avatar baked into one mesh and one texture. The arms and legs turn
  in the vertex shader (`avatarMaterial.js`, `poses.js`): no skeleton while playing.
- **Pets and blob shadows** (`game/actors/Actors.jsx`): two draw calls for all of them. **Customers** and their crumbs
  (`customers.js`): two more, only during a feast. A push at the gym: one for all the rings, and a mesh per open cart.
- **The world:** `world/lobby.js` and `world/Track.jsx` (ten zones, each made of its own food), built from
  `world/shapes.js`. All boxes in one `BlockSet`, round things in one `PropBuilder`.
- **The films of a PERFECT throw** (`game/cutscenes.js`, `fx/ShowFX.jsx`, `ui/hud/Show.jsx`): the clone kick and the punch, in turn, 3.4 s,
  a tap or Space skips to the hit. Everything in one follows from `flight.age` alone, and only what's drawn moves: never the mover, the
  distance or the Cash. A new one is an entry in `SHOWS`. The gate's posts and the track's walls get in the camera's way: look at it with
  the biggest sushi, at both ends of the line and upright on a phone.
- **Words in the world:** `client/src/game/text/`. Every sign shares one letter texture and two draw calls. Never a
  canvas per sign. `fade` is how far off a floating one goes; 0 = never.
- **Colour and mood:** the palette in `sceneStyle.js`, plus fog and sky.
- **Shadows:** blob shadows. Realtime shadows are HIGH only.
- No bloom or other post-processing on LOW. Keep see-through areas small.

## Rendering rules

- **Everyone starts on LOW**, on strong PCs too; MEDIUM and HIGH are picked in Settings.
- **Presets decide.** Every visual feature reads its settings from
  `client/src/store/quality.js`: `useQuality` in React, `getQuality()` in frame loops. Add a
  field to all three presets instead of checking for a device inside a component.
- **No separate meshes for repeated objects.** Static boxes go in a `BlockSet`, other static
  shapes in a `PropBuilder` (`blocks.js`), moving copies in one `InstancedMesh`.
- **No two surfaces in one plane, or they flicker.** Flat decoration stands at least `PROUD` (0.04) off what
  it's on, boxes never share a face, and coloured floors are cut to fit each other with `pave()`
  (`world/paving.js`) instead of being stacked.
- **Nothing between the camera and the player:** no lamp or tree near the gym's handles, the shelves or the spawn.
- **Draw order:** players first, then the world, the ground, and the sky last, so nothing hidden is shaded.
- **Share materials** through `sharedMaterials()`. A new shader must be compiled before it is
  first drawn (`ShaderWarmup.jsx`, or `compileAsync` then `linkPrograms`), or it causes a
  visible freeze on weak GPUs. Production builds don't report shader errors: a thing that's just missing
  usually has one (`cast` and the like are reserved words in GLSL). `npm run dev` does report them.
- **Nothing allocated per frame.** No `new Vector3/Color/Matrix4...`, `.clone()`, `.map()`,
  `.filter()` or object spread inside `useFrame`. Use module-level scratch objects (`_m`,
  `_q`, `_p`, as the existing files do).
- **No React or store updates inside `useFrame`.** Per-frame state lives in
  `game/runtime.js`. The 10 Hz loop in `game/ticker.js` copies slow-changing state to the
  store, and only when it changed.
- **Fixed pools** for particles and popups. Reuse the oldest when full.
- **LOW gets no particles.**
- **Dispose** geometries, materials and textures on unmount. A change of graphics level
  rebuilds the whole 3D view.

## Loading and weak networks

- **The loading screen stays until you stand in a room and everybody in it has their own avatar on**
  (`arrived` in the store, `avatar/useEveryoneDressed.js`, `entered` in `App.jsx`), but at most 7 s for yours and 3.5 s for the
  others': a slow avatar server never keeps anyone out. Somebody who joins later is seen once they're dressed.
  The networking code is fetched meanwhile.
- The lobby loads first. The track (`world/Track.jsx`) and every panel stay in their own chunks, and the
  track's zones are built one by one when the browser is idle.
- Work not needed for the first frame waits until the game is playable, then runs in
  `requestIdleCallback`.
- **Every `lazy()` component and every remote asset needs an `ErrorBoundary` or a fallback.**
  `Suspense` does not catch a failed download, and one uncaught failure removes the whole
  game from the screen.
- State the bundle size of any new dependency before adding it. Prefer writing 50 lines to
  adding a library.
- Models: GLB, compressed, at most 1 MB. Images: WebP, within the texture limit.

## HUD and controls

- Every feature works by touch and by keyboard/mouse from the first version.
- **Touchscreen laptops use fingers, mouse and keys in one game.** `useTouch` goes by the last one used.
  The joystick takes fingers only (`TouchControls.jsx`); the mouse turns the camera anywhere.
- **What you have** (rebirths, Power, Cash) is at the bottom left; with a joystick there, over the menu instead.
- Check the HUD at 844x390 and **724x319** (phone landscape, without and with the browser's bars), 390x844
  (phone portrait) and 1366x768 (small laptop): no overlaps, no cut-off text.
- Animate only `transform` and `opacity`. No `backdrop-filter`, and no animated `filter`,
  `box-shadow` or layout properties.
- **No gradients on boxes, no conic gradients, no masks.** The browser builds a GPU shader
  the first time each kind shows up, and the game freezes for 200-500 ms meanwhile. Use
  `brick(COLORS.x)` from `ui/hud/style.js`, and flat SVG shapes for light. Cards slide in;
  they never scale in. Gradient lettering (`StrokeText`) is fine.
- Values that change every frame are written through refs, not React state (`ui/hud/Throw.jsx`).

## Game rules and network

- `shared/` runs on both sides: `balance.js` (every number), `logic.js`, `session.js` (one
  player's game), `world.js` (where everything is), `field.js` (the rice you walk over), `mover.js` (walking), `quests.js` (daily quests),
  `emotes.js`, `knobs.js`.
- **The loop:** roll rice (`+add` a push, every `PUSH_METRES`), step over the line, stop the meter in the green
  (`game/throwing.js`; the sushi goes up over your head with the meter), get grains x the zone's multiplier in Cash. Power decides the distance.
- **The rich man** (`RICH`, drawn in `customers.js`): one throw in ten he comes to the feast and it pays 1.5 times as much. The server
  draws the lot, never for the guide's throw, and what he adds goes through `earned()` with the rest.
- **Power and level** come from the gym's treadmills (`CARTS`, drawn by `world/Gym.jsx`); better ones open with rebirths, and one
  that's still locked is a black shape. They're ramps, the only floor that isn't at 0: ask `groundAt` in `world.js`.
  Any way but forward lets go of a cart. **Everybody in the room fits at one cart**
  (`PLACES`, `LANE`): three at its one handle and two rows behind who help, in time with each other. You get the front-most free
  place, and move up when one in front of you frees up. Never limit how many may train. A rebirth takes level and Power
  and gives three times the Power per push, forever. Cash, rice and pets stay.
- **Everything is sold for Cash.** No Bloxity Gems. Prices are in `balance.js` (`PRODUCTS`, `RICES`, `EGGS`).
- **The guide runs once and is short** (`TUTORIAL`): roll, throw, buy, train, about half a minute in all. It's one line above
  RICE (`Hint` in `ui/hud/LevelBar.jsx`), never a card. Rebirth isn't in it. No "skip" buttons or offers in it.
- **Hats** (`HATS`, models in `avatar/hats.js`): for fun only, they never make anyone better.
- **Reasons to come back** scale with your best throw: three daily quests and a bonus, daily rewards and gifts
  pay in throws (`cashOf`), and time away pays Power for up to 8 hours (`AWAY`).
- **Rice grows back in 3 seconds** (`REGROW`), on both sides.
- **Everybody's sushi leaves a bare track in the rice you see.** It's worked out from where they walk (`RiceField.jsx`),
  nothing about it is sent, and what others rolled up still counts as fresh for you: a full room never costs anyone rice.
- **Sound is made in code, no files** (`client/src/audio/`). Your feet are one calm "tup" a step, the same everywhere, and hardly there while you roll.
  Whatever is heard often stays well under the music, with nothing low. Thuds and ticks never keep time (a drum); notes do, on the music's beat and in its chord (`beat` in `music.js`).
- **Rolling and eating** (`audio/rice.js`): a soft rain of grains while you go and a tune that joins the music (`TUNE`: change it with the music's `BARS`),
  an instrument for each rice (`VOICES`: a new rice needs a line there); crunch, "nyom" and a "yum!" together. Worked out once in memory.
- **Emotes** (`shared/emotes.js`, button beside the jump button, keys G and 1-8): a pose in `avatar/poses.js`,
  a sound in `sfx.js`, a face in `icons.js` and a line in a bubble. The server passes on only ids it knows.
- The server decides everything, how far a throw goes included; the client only sends intents (`net/actions.js`).
  The server checks each position against walking speed, and works out rice from the way walked.
- 10 players a room: `MAX_CLIENTS` in `GameRoom.js` and `ROOM_SIZE` in `deploy.yml`.
- **Boxity events** change the game through the knobs in `shared/knobs.js`, and nothing else does. All
  Cash, rice or Power earned in play goes through `earned()`; things bought never do. Keys are permanent, every value
  in a range must work, and Boxity draws all event news: build none here.
- **Boxity may draw banners around popups**: a popup leaves room at both sides and the bottom (`.pp-panel-room` in
  `index.css`), and new popups go through `Panel.jsx`. The game draws no ads of its own.
  The only ads are the shop's two rewarded videos.
- A token Boxity refuses makes a guest, never the account the client names (`bloxityApi.js`).
- Position updates stay at 10 Hz with interpolation. Never send from `useFrame`.
- After changing `balance.js`, run `node scripts/balance-sim.mjs` to see the pacing. Aim: the first rebirth after
  about 3 minutes, Golden Rice (the last) after about 10 hours.

## Before calling a change done

1. In `client/`: `npm run lint` and `npm run build`. Report chunk sizes that grew.
   In `server/`, if `shared/` or `server/` changed: `npm test`.
2. Look at it once in `npm run dev` too: React makes everything twice there, and a mesh kept in a module variable may be the
   one that is not on screen (set such variables in an effect, never in `useMemo`). Then `npm run preview`, and open `/?debug&offline`. Set the level with
   `__pp.useQuality.getState().setLevel('LOW')` and read `__ppPerf`: `maxCalls`,
   `maxTriangles`, `fps`, `textures`. The offline save is `sushi.save.v1` in localStorage.
3. Measure the lobby and a throw with a full room: `__pp.upsertRemotePlayer(id, state)` adds
   pretend players, nine of them. (One tab at a time: a hidden tab doesn't draw.)
4. In Chrome DevTools, repeat with CPU 4x slowdown and Fast 4G for load time and stutter. Use
   a fresh browser profile: shaders are cached, so a freeze shows only the first time.
5. Look at it on LOW, with a screenshot.
6. Report the budget table with real numbers. FPS from a fast PC says nothing about a
   low-end device: say which device it came from, and say so if no low-end device was tried.

## Known gaps

Remove each line once it is fixed.

- No low-end phone or PC has been tried yet; every number above comes from a fast laptop.
- `docs/` and `promo/` are still about the centipede game.
