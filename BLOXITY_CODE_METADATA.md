---
canDie: false
hasScore: true
---

# +1 Sushi Per Step: Boxity integration

The player cannot die: there is no death or game-over screen. You push a sushi roll over a field of
rice with your Bloxity avatar, and every step makes it bigger. Thrown down the track, it's eaten by
customers and pays Cash by how far it flew. Cash buys better rice, pets, upgrades and hats; the gym
gives Power for longer throws; a rebirth trades level and Power for three times the Power, forever.

Rooms hold 10 players (`MAX_CLIENTS` in `server/src/rooms/GameRoom.js`, `ROOM_SIZE` in
`.github/workflows/deploy.yml`, sent as `seatCap`: keep them the same). So a pod
takes one full room, and the matchmaker starts another pod for the next players.

## Screens

`gameplay` (rolling, throwing, training) and `panel` (a menu is open), declared with
`ads.declareScreens` right after `init()` (`client/src/bloxity/integration.js`). Both say
`show: false`: this game wants no banner ads anywhere. Rewarded videos (below) are its only ads.

## Events

The game server declares the knobs in `shared/knobs.js` when it starts and follows the live
values (`server/src/events.js`). Every client hears them on joining and on every change (`knobs`).
The game shows nothing about events itself.

| Knob             | Range         | What it does                                                     |
|------------------|---------------|------------------------------------------------------------------|
| `cashMultiplier` | 1-3 step 0.5  | Cash from throws, quests, dailies and gifts                      |
| `riceMultiplier` | 1-3 step 0.5  | Rice of every push                                               |
| `powerMultiplier`| 1-3 step 0.5  | Power and XP at the gym, and of time away                        |
| `bubbleRush`     | 1-3 step 0.5  | How often a bubble comes by at the gym                           |
| `skyColor`       | colour        | The sky                                                          |
| `fogColor`       | colour        | The horizon and the haze                                         |
| `fogDensity`     | 0-1 step 0.1  | How near the haze starts (at 1, about half as far as usual)      |

Things bought are never multiplied. Not declared, because the game can't do them on every device
or they'd break the server's checks: weather, time of day, light, walking speed, jump, gravity.

## Emotes

The game has eight emotes of its own; each one picked in Boxity's menu plays the closest
of them (`client/src/bloxity/emotes.js`, by the names from `/v1/avatar/emotes`).
Ids that aren't on that list do nothing.

## Leaderboards

Scores are reported by the **game server**, never by the client
(`server/src/bloxityLeaderboards.js`, `BLOXITY_LEADERBOARDS`). Every ~20 s and when a
player leaves, each pod sends the changed scores of its verified players to
`POST {api}/v1/leaderboards/hosted/{BLOXITY_GAME_ID}/report` as `legion_<userId>`.

| Board      | Label          | Score                                | Format  |
|------------|----------------|--------------------------------------|---------|
| `rebirths` | Rebirths       | `profile.rebirths`                   | number  |
| `cash`     | Total Cash     | `profile.stats.totalCash`            | compact |
| `playtime` | Minutes Played | `floor(profile.stats.playtime / 60)` | number  |

All three are `order: desc`, `mode: best`, `reset: none`.

## Purchases

None. Everything in the game is bought with Cash, which is earned by playing (`PRODUCTS`,
`RICES` and `EGGS` in `shared/balance.js`): no Gems products, no purchase webhook.

## Rewarded ads

Two in the shop (x2 Rice and x2 Cash for a few minutes), shown only where the SDK says a
rewarded ad is available. The client sends `adReward { placement, rewardToken }`; the
server verifies the token with `POST {api}/v1/ads/reward/verify` before granting anything.

## Open Rooms

Each pod reports its rooms every 2 s to `POST {MATCHMAKER_REPORT_URL}/{BLOXITY_GAME_ID}/rooms`
(`server/src/legionRoomReporter.js`, installed after `listen()`), so they show under
"Open Rooms" on the game page. The client joins `?roomId=` when it starts and falls back
to normal matchmaking if that room is gone or full.

## Avatars

The whole avatar is used: body, skin and everything worn. `client/src/game/avatar/bake.js` downloads the
parts and bakes them into one mesh with one texture per player (256 px on LOW, 512 px above), so a
player is one draw call whatever they wear. An item with too many triangles isn't worn, and neither is
what no longer fits in the limit for a whole player (`itemTriangles` and `avatarTriangles` in
`client/src/store/quality.js`). A player wearing an uploaded character (`characterId`) gets that character
via `avatar.getCharacter()` / `getCharacterFor()`, with hair and hats fitted by
`characterAccessoryMatrix`. Until an avatar has loaded, and if its download fails, a plain blocky one is shown.

## Server environment

| Variable                | Purpose                                                       |
|-------------------------|---------------------------------------------------------------|
| `BLOXITY_REPORT_TOKEN`  | Token for leaderboards, rooms and events (none set = none of them) |
| `MATCHMAKER_REPORT_URL` | Where the Open Rooms reporter posts (injected by Boxity hosting) |
| `BLOXITY_GAME_ID`       | Hosted game id for reports (default `1-sushi-per-step`)              |
| `MONGODB_URI`           | Shared database for profiles (SQLite without)                 |
| `BLOXITY_API_URL` etc.  | Platform URLs; production defaults (`server/src/bloxityEnv.js`) |
