# Novamon Café

**Cart id:** `novamon-cafe` · **Title:** Novamon Café · **Shelf:** Build · **Orientation:** portrait ·
**Status:** Playable through café level 10, including the Golden Café and continued play.

The café has nine rooms, eight stations, 13 standard dishes, 45 recruitable species, and 30 Daily Special rewards.
The first session brings Patchpuff to visit and unlocks the Garden Patio in a few minutes. Patchpuff requests a
dish from the starter’s station for that visit. The level 2, 3 and 4 XP targets are 24, 100 and 240 in this build.
Daily Specials roll over at local midnight, assign a dish and a cook type from the current café, and award
their prizes automatically when a customer is served. The Café Book tracks friends, dishes, décor and records.

Novamon Café is a relaxed café-building and management game for NOVA Mobile, set in the world of Novamon Gym
Challenge (`docs/carts/novamon.md`). You take over a run-down café at the edge of a Novamon meadow. Townsfolk come in
for tea and cake, and the Novamon cook it: Fire mons bake, Water mons brew tea, Electric mons run the espresso
machine. You build the café up room by room and decorate it to attract wild mons. When a visiting mon is served its
favorite dish, it joins your staff. The goal is to befriend all 45 species and win the **Golden Café** award. After
that, the café keeps going for as long as you like.

- **A session takes 2 to 5 minutes.** You check in, collect what happened while you were away, rearrange staff, build
  something new, and greet a visitor.
- **The café keeps running slowly while you're away**, for up to 8 hours. Nothing is lost by not playing, and there's
  no energy system, no paid speed-up and no shop (nova-mobile `AGENTS.md`: no money).
- **The play is management with light tapping.** It isn't a rush-hour time-management game. Customers are patient,
  orders route themselves, and taps speed things up but are never required.

This document is written for the implementer. Every number in it is a starting value, and all of them live in one
`CONFIG` object (section 12).

---

## Contents

1. Platform fit and architecture
2. A session, step by step
3. Types and stations
4. Staff: work styles, energy and friendship
5. The menu, orders and customers
6. Rooms, slots, decor and appeal
7. Visitors and befriending
8. Time: the simulation, day and night, and time away
9. Progression and the Golden Café
10. The Daily Special and the Café Book
11. Screens and controls
12. Configuration constants
13. Save data
14. Art and audio
15. Build phases
16. Tests and balance checks

---

## 1. Platform fit and architecture

The cart follows the pattern of `novamon`: the rules are a pure, deterministic JavaScript module, and the interface
is a DOM page.

```
carts/novamon-cafe/
  game.json            manifest (SPEC 9.2): "shelf": "Build", "orientations": ["portrait"]
  code.js              the rules: pure exported functions, no DOM, no Math.random, no Date
  assets/data.mjs      static data: CONFIG, species, stations, dishes, rooms, decor, customers
  assets/...           pictures (section 14), including the 45 mon portraits copied from carts/novamon/assets/mons/
play/novamon-cafe/
  index.html           the link page (SPEC 9.6) and the app shell
  cafe.css
  cafe.mjs             the interface: screens, input, save and load, animation
  audio.mjs            Web Audio music and effects, adapted from play/novamon/audio.mjs
tests/novamon-cafe.test.mjs   node:test tests (section 16)
docs/carts/novamon-cafe.md    this spec
```

- **The mon portraits and species names** come from Gym Challenge. Copy the 45 portraits into this cart's `assets/`
  and list them in its `game.json` (nova-mobile `AGENTS.md`: copy shared art, don't link across carts). The species
  table in `data.mjs` copies names and types from `carts/novamon/assets/data.mjs`. Battle stats and moves aren't
  used here.
- **Pure functions over a plain JSON café state.** For example:
  - `newCafe({ seed, starter })` returns a café
  - `advance(cafe, now)` runs the simulation up to the wall-clock time `now` (section 8) and returns
    `{ cafe, away }`, where `away` is a summary when time away was simulated
  - Actions return a new café: `assign(cafe, monId, stationId)`, `rush(cafe, orderId)`, `buyRoom(cafe, roomId)`,
    `upgradeStation(cafe, stationId)`, `buyDecor(cafe, decorId)`, `placeDecor(cafe, slotId, decorId | null)`,
    `setMenu(cafe, dishId, on)`, `befriend(cafe, visitorId)` and `treat(cafe, monId)`
- **All randomness comes from a seeded generator kept in the café** (`cafe.rng`, a 32-bit sfc32 or mulberry32 state).
  There are no `Math.random`, `Date`, `fetch` or other network APIs (SPEC 13.2).
- **The wall clock is an input** (SPEC 8). The interface reads `Date.now()` and the local date and passes them to the
  rules. The rules never read the clock themselves.
- **Replays:** the starting save plus the list of `[now, action, args]` calls reproduces the same café state, step for
  step (SPEC 10.1). Tests and the balance bot drive the game this way.

The interface (`cafe.mjs`) holds no rules. It calls `code.js` about once a second and on every action, then renders,
animates and saves the result. Mon walking, bobbing and steam puffs are purely visual and stay in the interface.

---

## 2. A session, step by step

1. **Welcome back.** If more than `CONFIG.awayAfter` (30 seconds) passed since the last update, a **While you were
   away** card sums up the time away: customers served, coins earned, dishes made, and any visitor waiting at the door
   (section 8.3). Tap **Collect** to continue.
2. **Watch the café work.** Customers come in, sit at tables and order. Orders go to the stations, staff cook them,
   and dishes are carried to the tables. Coins and café XP come in as customers leave happy.
3. **Tap to help** if you like:
   - Tap an order bubble to **rush** it: it moves to the front of its station's queue and cooks at double speed.
   - Tap a tired mon to send it to the staff room.
4. **Manage the staff.** Move mons between stations to match types to jobs (section 3). Give a mon a **treat** to
   raise its friendship (section 4.4).
5. **Build and decorate.** Spend coins on rooms, station upgrades and decor. Decor raises the **appeal** of types,
   and appeal brings wild mons to visit (section 6).
6. **Greet visitors.** A wild mon sits by the door. Tap it to see its favorite dish, then tap **Make it** to cook that
   dish for free. When it's served, the mon joins the café (section 7).

The first session is guided: pick a starter, see one order cooked, place one decor piece, and befriend Patchpuff, who
arrives on schedule as the tutorial visitor.

---

## 3. Types and stations

Every one of the 15 types (Normal, Fire, Water, Electric, Grass, Ice, Fighting, Poison, Ground, Flying, Psychic,
Bug, Rock, Ghost, Dragon) has at least one station where it's the **best fit**.

| Station | Best types | Job | Unlocks at café level |
|---|---|---|---|
| Oven | Fire, Dragon | Buns, tarts, cakes | 1 |
| Tea bar | Water, Grass | Tea, soda, herbal drinks | 1 |
| Garden | Grass, Bug, Ground | Grows berries and herbs (ingredients) | 2 |
| Espresso bar | Electric | Coffee | 3 |
| Delivery hatch | Flying, Normal | Takes to-go orders out | 4 |
| Frost counter | Ice | Snow cones and sundaes | 5 |
| Kitchen | Fighting, Rock | Platters and stews for groups | 6 |
| Night lounge | Ghost, Psychic, Poison | Dream cocoa, and comfort at night | 7 |

- **Fit:** a mon at a station where its type is a best fit works at `CONFIG.fitBest` = 1.5×. Any other mon works at
  `CONFIG.fitOther` = 0.75×. Every mon can work every station, so a small café is never stuck.
- **Staff slots:** a station starts with 1 slot. Upgrades (section 6.3) add a 2nd and a 3rd slot.
- **The counter** (taking orders and payments) is automatic and has no staff. Dishes are carried to tables
  automatically as well. Only Delivery has carrying staff, for to-go orders.

---

## 4. Staff: work styles, energy and friendship

### 4.1 Mons

A **mon** is a species with a nickname (defaulting to the species name), friendship XP and energy. Each species
appears at most once in the café: befriending is collecting.

### 4.2 Work styles

Each type's three Gym Challenge roles become work styles, so the three species of a type are different choices of
staff, not upgrades of each other:

| Gym role | Work style | Effect |
|---|---|---|
| Striker | **Quick** | Works 1.3× faster, and energy drains 1.25× faster |
| Bruiser | **Hearty** | 20% chance to make a **double batch**: a second copy of the dish for the next order of it |
| Tank | **Steady** | Energy drains at 0.6×, so it works long shifts |

### 4.3 Energy

- **Energy** runs from 0 to 100. Working drains `CONFIG.drainPerMin` = 6 per minute of work, multiplied by the work
  style.
- **A mon below `CONFIG.tiredAt` = 15 energy** walks to the staff room and rests until it reaches
  `CONFIG.restedAt` = 80, regaining `CONFIG.restPerMin` = 20 per minute. Its station slot stays assigned to it.
- **If the staff room is full**, a tired mon keeps working at half speed until a seat frees up.
- **Staff room seats** start at 2 and grow with café level (section 9).
- Energy is never a cost the player pays. It sets a rhythm: a café with spare staff or Steady mons keeps cooking
  through the rest breaks.

### 4.4 Friendship

- **Friendship XP:** +1 for each dish made, and +25 for a **treat**.
- **A treat** is the mon's favorite dish, cooked by a staff member as a free order and eaten in the staff room. It
  refills the mon's energy. A mon can have one treat every `CONFIG.treatCooldown` = 20 minutes of simulated time.
- **Levels:** 1 to 5 at 0, 40, 120, 260 and 480 XP. Each level adds +5% work speed.
  - **Level 3** unlocks the mon's **signature dish**: a variant of its favorite dish with its own name (for example
    "Pyrrot's Ember Bun") that sells for 1.5× the price. It goes on the menu and is cooked only by that mon.
  - **Level 5** gives the mon a golden apron (cosmetic) and counts toward the Golden Café (section 9.2).

---

## 5. The menu, orders and customers

### 5.1 Dishes

| Dish | Station | Seconds | Price | Ingredient | Café level |
|---|---|---|---|---|---|
| Ember Bun | Oven | 8 | 6 | — | 1 |
| Leaf Tea | Tea bar | 6 | 5 | — | 1 |
| Lagoon Soda | Tea bar | 10 | 9 | — | 2 |
| Berry Tart | Oven | 14 | 12 | Berry | 2 |
| Honey Herb Tea | Tea bar | 16 | 15 | Herb | 3 |
| Spark Espresso | Espresso bar | 5 | 7 | — | 3 |
| Thunder Latte | Espresso bar | 12 | 14 | — | 4 |
| Snow Cone | Frost counter | 7 | 8 | — | 5 |
| Glacier Sundae | Frost counter | 18 | 22 | Berry | 6 |
| Dragonfruit Cake | Oven | 30 | 30 | Berry | 6 |
| Hearty Stew | Kitchen | 25 | 28 | Herb | 6 |
| Boulder Platter | Kitchen | 40 | 50 | Berry, Herb | 7 |
| Dream Cocoa | Night lounge | 12 | 16 | — | 7 (night only) |

- **Seconds** is the cooking time at 1.0× speed. The real time is
  `seconds / (fit × style × friendship × rush)`.
- **The Garden** makes ingredients rather than dishes: each gardener produces a Berry every 20 seconds and a Herb
  every 30 seconds at 1.0× speed, alternating. Storage holds `CONFIG.pantryMax` = 20 of each. A dish that needs a
  missing ingredient waits in the queue, and its bubble shows the ingredient icon.
- **The menu board:** the player can switch any unlocked dish off. Customers order only dishes that are on. This is
  the main way to steer the café, for example by switching off Berry dishes until a gardener is hired.

### 5.2 Customers

- **Who:** 8 townsfolk characters (section 14), drawn at random. They're people, not mons, so wild mons stay special.
- **Arrival:** a new customer arrives every `max(CONFIG.arriveMin, CONFIG.arriveBase − CONFIG.arrivePerAppeal ×
  totalAppeal)` seconds, ±30% jitter, as long as a table is free. The starting values are 4, 14 and 0.05.
- **Their order:** 1 dish (60%), 2 dishes (35%) or a group order of 3 (5%), drawn from the dishes that are on, with
  cheaper dishes weighted higher (weight = 1 / price^0.5). From café level 4, 20% of customers are **to-go**: they
  wait at the hatch, and a Delivery mon carries their order out, a 15-second trip at 1.0× speed. To-go orders pay
  1.5×.
- **Patience:** `CONFIG.patience` = 120 seconds from ordering. The Night lounge adds +50% at night.
- **Paying:** a fully served customer pays the sum of the prices, plus a tip of 10% + 1% per 10 total appeal (capped
  at 30%), and gives +1 café XP per dish.
- **Running out of patience:** the customer leaves without paying, with a sigh, and gives no XP. There's no other
  penalty. The café's **smile rate** (happy customers out of the last 50) is shown on the café sign.

### 5.3 Queues

Each station has a first-in, first-out queue of dish orders. Free staff at the station take the first order they can
make (one waiting for an ingredient is skipped, not blocking). A **rush** moves an order to the front and doubles its
cooking speed. Rushes are unlimited, since they're the light tapping the game rewards.

---

## 6. Rooms, slots, decor and appeal

### 6.1 Rooms

The café is a vertical stack of rooms seen from the side. The player scrolls up and down.

| Room | Café level | Cost | Contains |
|---|---|---|---|
| Ground floor | 1 | — | Oven, Tea bar, 3 tables, staff room (2 seats), 3 decor slots |
| Garden patio | 2 | 150 | Garden, 2 tables, 3 decor slots |
| Espresso corner | 3 | 400 | Espresso bar, 2 tables, 3 decor slots |
| Front terrace | 4 | 900 | Delivery hatch, 3 tables, 4 decor slots |
| Frost parlor | 5 | 1,800 | Frost counter, 2 tables, 3 decor slots |
| Cellar kitchen | 6 | 3,500 | Kitchen, 1 group table (a group order of 3 needs it), 3 decor slots |
| Night lounge | 7 | 6,000 | Night lounge, 3 tables, 4 decor slots; night mode begins (section 8.2) |
| Upper dining room | 8 | 10,000 | 4 tables, 5 decor slots, +2 staff room seats |
| Rooftop garden | 9 | 16,000 | 3 tables, 5 decor slots, with Dragon and Flying decor bonuses ×2 |

- Buying a room needs both its café level and its cost.
- **Slots are fixed** for each room: station slots, table slots and decor slots are set positions. There's no free
  placement grid. Decor slots are of 3 kinds (wall, floor and table top), and each decor piece fits one kind.

### 6.2 Decor

- **About 40 pieces** at the start, each with a cost, a slot kind and appeal for 1 or 2 types. For example:
  - Lantern Garland (wall, 120 coins): Fire +3, Ghost +1
  - Pebble Fountain (floor, 300 coins): Water +4, Rock +2
  - Moss Teacups (table, 80 coins): Grass +2
- **Owned decor** can be moved between slots freely, and taken down into storage. It's never sold or lost.
- **Daily decor** (section 10.1) are extra pieces that can only be won.

### 6.3 Station upgrades

Each station has tiers 1 to 3. Tier 2 costs 4× the room's cost and tier 3 costs 10× (the Ground floor counts as 100).
Each tier adds a staff slot and +20% speed.

### 6.4 Appeal

The **appeal** of a type is the sum of:
- the appeal of placed decor for that type (doubled on the Rooftop for Dragon and Flying)
- +1 for each staff mon of that type
- +2 if a station where that type is a best fit is built

**Total appeal**, the sum over all types, speeds up customer arrivals and raises tips (section 5.2). The appeal of
each type decides which wild mons visit (section 7). The Build screen shows each type's appeal as a row of
type-colored bars, with a marker at each visitor threshold.

---

## 7. Visitors and befriending

- **Which species can visit:** each type's three species have appeal thresholds in this order: **Bruiser 6, Striker
  15, Tank 28** (`CONFIG.visitAt`). A species can visit when its type's appeal reaches its threshold, the room for its
  best-fit station is built, and it hasn't been befriended. Ghost, Psychic and Poison mons visit only at night.
- **Visits:** every 120 seconds of simulated time, if fewer than `CONFIG.maxVisitors` = 2 visitors are present,
  there's a 34% chance that one eligible species arrives, picked at random and weighted toward the lowest threshold.
- **A visitor** sits on the bench by the door with a thought bubble showing its favorite dish, and stays for
  `CONFIG.visitStay` = 300 seconds. If it leaves, it can come back later.
- **Befriending:** tap the visitor, then **Make it**. Its favorite dish is added to the front of the right station's
  queue for free. When it's served, the mon joins the café. If all station slots are full, it rests in the
  **Meadow** (the roster) until the player assigns it.
- **Favorite dishes** are set in `data.mjs`, one per species. As a rule, the Striker likes a cheap dish, the Bruiser
  a mid-price one and the Tank an expensive one, and a dish from its own best-fit station where possible. A favorite
  dish that isn't unlocked yet keeps the species from visiting until it is.
- **Starters:** a new café starts with a choice of **Embercub** (Fire), **Tidal** (Water) or **Mosshell** (Grass).
  Patchpuff (Normal) is the tutorial visitor and is befriended in the first session.

---

## 8. Time: the simulation, day and night, and time away

### 8.1 The simulation

- **The rules run in whole simulated seconds.** `advance(cafe, now)` computes the active time since `cafe.clock`,
  and runs that many 1-second steps. One step updates arrivals, cooking, carrying, energy, the garden, visitors and
  patience in a fixed order.
- **`cafe.clock` only moves forward.** If `now` is earlier than `cafe.clock` (the device clock was set back), nothing
  happens and the clock stays where it is.
- **Fractions** of a second carry over in `cafe.clockRemainder`, so calling `advance` 4 times a second or once a
  second gives the same state.

### 8.2 Day and night

- From café level 7 there's a day and night cycle of simulated time: 10 minutes of day, then 5 of night.
- At night the lighting goes warm and dim, the Night lounge opens (Dream Cocoa goes on the menu), lounge staff give
  +50% patience, and Ghost, Psychic and Poison mons can visit.
- The cycle uses simulated time, not the device's time of day, so every player gets night regularly.

### 8.3 Time away

- **Away** means a gap longer than `CONFIG.awayAfter` = 30 seconds. The interface calls `catchUp(cafe, now)` on
  return or after a long timer gap. The simulation uses active time for ordinary `advance` calls.
- The first 30 seconds of a gap run at full pace. The rest runs at `CONFIG.awayPace` = 0.012, with a total cap of
  `CONFIG.awayCap` = 8 hours. An eight-hour gap advances about 6 minutes and 15 seconds of simulated time. During
  the slower portion:
  - staff don't take treats, and nothing is rushed
  - existing visitors stay until the player returns. If the bench is empty, at most one new visitor arrives
  - customers are 2× as patient, so a café left alone isn't punished for being unattended
- **The away summary** is built while simulating: customers served, coins, XP, dishes by type, ingredients grown,
  and any visitors waiting. The gains and the pending recap are saved together so reloading cannot pay out twice.

---

## 9. Progression and the Golden Café

### 9.1 Café levels

- **Café XP** comes from served dishes (section 5.2). Levels 1 to 10 need 0, 24, 100, 240, 700, 1,800, 3,200, 5,200,
  8,000 and 12,600 total XP.
- Each level unlocks its room (section 6.1), its dishes (section 5.1) and new decor in the catalog. The staff room
  gains a seat at levels 3, 5 and 7, as well as the 2 from the Upper dining room.
- A level-up plays a fanfare and shows what's new.

### 9.2 The Golden Café

- **The goal:** café level 10, all 45 species befriended, and at least 15 mons at friendship level 5.
- **Reaching it** plays a short celebration: the sign turns gold, the staff line up in front of the café, and the
  credits roll. The player gets the Golden Sign decor.
- **After that** the game carries on with no end: the Daily Special, friendship for every mon, and completing the
  decor catalog. The Café Book tracks completion for all three.

---

## 10. The Daily Special and the Café Book

### 10.1 The Daily Special

- **The seed** comes from the local date: `hashString("novamon-cafe-daily-" + "YYYY-MM-DD")`. It picks one unlocked
  dish and one type with at least one staff member.
- **The goal:** serve `CONFIG.dailyCount` = 15 of that dish, cooked by a mon of that type, before the local date
  changes. For example: "Today's Special: Berry Tart, baked by a Fire mon."
- **The reward:** a piece of daily decor not yet owned, chosen by the seed from a pool of 30. When all are owned, it's
  500 coins.
- Progress counts during time away. The interface passes local-date boundaries to `advance` and `catchUp`, so orders completed across midnight count toward the right Special.

### 10.2 The Café Book

A collection book with three tabs:
- **Mons:** all 45 species, shown as silhouettes until befriended. A silhouette has a hint ("Loves Fire decor"). A
  befriended mon shows its work style, favorite dish, friendship level and best station.
- **Dishes:** every dish and signature dish, with how many have been made.
- **Decor:** the catalog, including daily decor, with owned pieces marked.

Records: total customers served, coins earned, best smile rate, Daily Specials completed and the Daily streak.

---

## 11. Screens and controls

The layout is portrait and one-thumbed. Main actions go at the bottom, where the thumb reaches. Every touch target is
at least 44 × 44 CSS pixels (SPEC 4.1), and text is at least 15 CSS pixels. Content stays inside the safe area.

1. **The café** is the main screen:
   - **The top bar** shows coins, the café level with its XP bar, the smile rate, and a day or night icon.
   - **The café view:** the rooms stacked vertically, scrolled with a drag. Mons walk between stations and the staff
     room, customers sit and order, and order bubbles float above the stations.
   - **The bottom bar:** **Staff**, **Build**, **Menu**, **Book** and a gear button for settings.
   - **Taps in the café:** an order bubble rushes it, a mon opens its card, a visitor opens the befriend sheet, and
     the Daily Special ribbon opens its progress.
2. **While you were away:** a card with the summary (section 8.3) and **Collect**.
3. **Mon card** (a bottom sheet): its portrait, name, type, work style, energy, friendship, favorite dish, and the
   buttons **Assign**, **Treat**, **Rest** and **Rename**.
4. **Staff:** each station as a row of slots with the assigned mons and their fit (a star for best fit), plus the
   Meadow below. Drag a mon onto a slot, or tap a mon and then a slot. This reuses the drag pattern of Gym
   Challenge's `team-drag.mjs`.
5. **Build:** the café view with slots highlighted. Tap a locked room to buy it, a station to upgrade it, and a decor
   slot to open the catalog sheet filtered to that slot's kind, showing each piece's appeal. The type-appeal bars sit
   at the top of the sheet.
6. **Menu:** the menu board, with an on or off switch for each unlocked dish, its station and its price.
7. **Befriend sheet:** the visitor's portrait, name, type, work style and favorite dish, with **Make it**.
8. **Book:** the Café Book (section 10.2).
9. **How to play:** 5 short illustrated cards (orders, staff and types, decor and appeal, visitors, time away).
10. **Settings:** music and effects volume, haptics, a reduced-motion toggle, and **Start over** behind a confirm.

---

## 12. Configuration constants

All of these go in one `CONFIG` object in `assets/data.mjs`, and the rules code reads them only from there. The
stations, dishes, rooms, decor, species and customer table also go in `data.mjs` as data.

```js
export const CONFIG = {
  fitBest: 1.5, fitOther: 0.75,
  styles: { quick: { speed: 1.3, drain: 1.25 }, hearty: { double: 0.2 }, steady: { drain: 0.6 } },
  drainPerMin: 6, restPerMin: 20, tiredAt: 15, restedAt: 80, tiredSpeed: 0.5,
  friendshipLevels: [0, 40, 120, 260, 480], friendshipSpeed: 0.05, treatXp: 25, treatCooldown: 1200,
  signatureLevel: 3, signaturePrice: 1.5,
  arriveBase: 14, arriveMin: 4, arrivePerAppeal: 0.05, jitter: 0.3,
  orderSizes: [0.6, 0.35, 0.05], togoFrom: 4, togoShare: 0.2, togoPay: 1.5, tripSeconds: 15,
  patience: 120, loungePatience: 1.5, tipBase: 0.1, tipPer10Appeal: 0.01, tipMax: 0.3,
  pantryMax: 20, berrySeconds: 20, herbSeconds: 30, rushSpeed: 2,
  tierCost: [1, 4, 10], tierSpeed: 0.2,
  visitAt: { Bruiser: 6, Striker: 15, Tank: 28 }, visitCheck: 120, visitChance: 0.34, maxVisitors: 2,
  visitStay: 300,
  dayLength: 600, nightLength: 300, nightFrom: 7,
  awayAfter: 30, awayPace: 0.012, awayCap: 28800, awayPatience: 2,
  levelXp: [0, 24, 100, 240, 700, 1800, 3200, 5200, 8000, 12600],
  dailyCount: 15, dailyFallbackCoins: 500,
  goldenFriends: 15,
};
```

---

## 13. Save data

- **Where:** `localStorage` key `nova-mobile.novamon-cafe.save`, as JSON. Wrap reads and writes in try/catch. If
  storage is refused, the game still runs and shows a "Progress isn't being saved in this browser" notice.
- **Shape:**
  ```js
  { format: 1,
    cafe: { seed, rng, clock, clockRemainder, coins, xp, level, smiles: [...],
            rooms: { [roomId]: { tier, decor: { [slotId]: decorId | null } } },
            mons: { [speciesId]: { nickname, xp, energy, station: stationId | null, resting, lastTreat } },
            stations: { [stationId]: { queue: [...], working: [...] } },
            customers: [...], visitors: [...], pantry: { berry, herb },
            menu: { [dishId]: true | false }, decor: { [decorId]: count },
            daily: { date, dishId, type, count, done },
            records: { served, coins, bestSmiles, dailies, dailyStreak, lastDailyDate }, golden: false },
    book: { dishes: { [dishId]: made } },
    settings: { music, sfx, haptics, reducedMotion } }
  ```
- **When:** after every action, and every 10 seconds while the café is open. Closing the app at any point loses at
  most 10 seconds, which time away covers anyway.
- **Size:** the save is tens of KB at most, well under the 1 MB budget.
- **Migration:** `readSave` checks `format` and fills in missing fields with defaults.

---

## 14. Art and audio

### 14.1 Art direction

- **The look:** the same bright, bold-outlined Novamon cartoon style as Gym Challenge, in a cozy setting: warm wood,
  soft lamplight, pastel tiles and plants. Each room has its own palette (the Frost parlor in icy blues, the Night
  lounge in deep plum with candlelight).
- **Mons** reuse the 45 Gym Challenge portraits at a smaller size. The interface brings them to life with code: a
  walking bob, a squash when they finish a dish, a hop when they're befriended, and mirroring for direction.
- **The interface:** rounded cream cards and wooden signs. The game's style is its own. The NOVA brand colors are
  for the website only (nova-mobile `AGENTS.md`).
- **Format:** pictures are PNG or WebP with transparent backgrounds, drawn at 2× the size they're shown at.

### 14.2 Asset list

| Asset | Count | Size | Notes |
|---|---|---|---|
| Mon portraits | 45 | 512 × 512 | Copied from `carts/novamon/assets/mons/` |
| Room backgrounds | 9 | 720 × 640 | One per room, each with a night variant (a tint or a second picture) from level 7 |
| Stations | 8 | 256 × 256 | One picture per station, with tiers shown by trim and a badge |
| Dish icons | 13 + signature frame | 128 × 128 | Signature dishes use the base dish with a gold frame and the mon's icon |
| Ingredient icons | 2 | 96 × 96 | Berry and Herb |
| Decor | ~40 + 30 daily | 256 × 256 | Each made for its slot kind (wall, floor or table) |
| Townsfolk | 8 | 256 × 384 | Customers, each with a sitting pose and a happy and a sad face |
| Tables and the staff room | 3 | Responsive | Table, group table and staff-room bench |
| Logo | 1 | Included in poster | "NOVAMON CAFÉ" |
| Poster | 1 | **1200 × 630** | Required by the manifest (SPEC 9.2) |
| App icon | 1 | **512 × 512** | Required by the manifest |

The shared NOVA Mobile assets (`docs/SHARED_ASSETS.md`) can supply coins, hearts, stars, sparkles and navigation
icons. Copy them into `carts/novamon-cafe/assets/` and list them in `game.json`. List the authors and the licenses of
anything not made for the cart in `credits`.

### 14.3 Audio

Adapt the step sequencer in `play/novamon/audio.mjs` (copy it, don't import it).

- **Music loops:** a relaxed lo-fi day theme (about 84 BPM: soft keys, brushed drums, warm bass) and a night theme
  (slower, with a dreamy pad). Short stingers for a level-up, a befriending and the Golden Café celebration.
- **Effects:**
  - a tap and a sheet opening
  - an order ding, a dish done and a coin
  - a rush whoosh
  - decor placed and a room built
  - a visitor arriving and a befriending sparkle
  - a treat munch
  - a sad sigh when a customer leaves unserved
- **Audio starts after the first touch** (SPEC 7). Music and effects have separate volume settings.

---

## 15. Build phases

| Phase | Contents | Done when |
|---|---|---|
| **1: Core café** | Sections 3 to 6 and 8.1: the Ground floor to the Front terrace (levels 1 to 4), staff, energy, the menu, customers, decor, appeal, saves, the café, staff, build and menu screens, and 15 species visiting | A new café can be played to level 4 with 15 species, and the tests in section 16 pass |
| **2: Time and friends** | Sections 7, 8.3 and 4.4: all visitors, time away with the summary, friendship, treats and signature dishes, levels 5 to 7, day and night | A café left closed for 8 hours gives the same summary on two devices from the same save |
| **3: The full café** | Levels 8 to 10, all 45 species, the Golden Café, the Daily Special, the Café Book, full art and audio, How to play | — |

The first pull request for this cart is this spec alone (SPEC 13.1). The cart's pull requests then follow the phases.

---

## 16. Tests and balance checks

### 16.1 Rule tests (`tests/novamon-cafe.test.mjs`, node:test, run by `tools/verify.js`)

- **Data:**
  - every species has a valid type, a work style from its Gym Challenge role, and a favorite dish that exists
  - every type is a best fit at one or more stations, and every type has 3 species
  - every dish's station and ingredients exist, and every room's slots are valid
  - the species names and types match `carts/novamon/assets/data.mjs`
- **Cooking:** a fixed café and seed give a fixed dish completion time (a golden value). Fit, style, friendship and
  rush multiply as section 5.1 says.
- **Queues:** an order waiting for an ingredient doesn't block the order behind it, and a rushed order moves to the
  front.
- **Energy:** a tired mon rests and comes back. With a full staff room it works at half speed.
- **Visitors:** a species never visits below its threshold, before its room or dish is unlocked, or after it's been
  befriended, and night types visit only at night.
- **Time:**
  - `advance` called once for 600 seconds gives the same state as 600 calls of 1 second, and as 2,400 calls of 0.25
    seconds
  - a clock set backward changes nothing
  - a gap is capped at 8 hours, and the part after 30 seconds runs at the configured away rate
- **Determinism:** the same starting save and the same `[now, action, args]` list give the same state hash.
- **Saves:**
  - a save round-trips through JSON
  - an old save with fields missing loads with defaults

### 16.2 Balance bot (a node script in `carts/novamon-cafe/tests/`, not run in CI)

The bot simulates three five-minute sessions a day at 8:00, 13:00, and 20:00. It buys rooms as they unlock, assigns
staff, places decor to attract eligible species, requests visitors' favorite dishes, and gives treats. The hands-off
profile lets new staff auto-assign to stations, buys rooms, and interacts with visitors it can already serve.

| Milestone | Target |
|---|---|
| Garden Patio | First five-minute session |
| Café level 3 | First day |
| Café level 5 | Day 2 |
| 15 species befriended | Days 4 to 7 |
| Café level 10 | Days 14 to 21 |
| All 45 species and the Golden Café | Days 21 to 35 |

- **Smile rate:** a bot that matches types well keeps 85% or more. One that never moves staff stays above 60%.
- **Time away:** 8 hours closed earns between 1 and 1.5 five-minute live sessions' worth of coins, measured from
  the same café state on day 14.
- **Variety:** in the bot's day-14 cafés, no single station uses more than 30% of all staff.

Run the 100-seed sweep with `node carts/novamon-cafe/tests/balance.mjs`. Use `--baseline` for the prior rates and
`--mode=hands-off --days=14` for the hands-off smile rate. The report includes medians, ranges, and how many seeds
reached each milestone.

| Result | Median | Range across 100 seeds |
|---|---:|---:|
| Garden Patio | 3 min 30 sec | 2 min 45 sec to 4 min 15 sec |
| Café level 3 | Day 1 | Day 1 |
| Café level 5 | Day 2 | Days 2 to 3 |
| 15 species befriended | Day 4 | Days 3 to 5 |
| All 45 species befriended | Day 15 | Days 11 to 23 |
| Café level 10 | Day 21 | Day 21 |
| Golden Café | Day 21 | Days 21 to 23 |
| Coins from 8 hours away per five minutes live | 1.25× | 1.09× to 1.56× |
| Day 14 smile rate, managed | 100% | 88% to 100% |
| Day 14 smile rate, hands-off | 100% | 82% to 100% |
