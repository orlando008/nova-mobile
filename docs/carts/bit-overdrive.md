# Bit: Overdrive

Swipe across three lanes, jump orange hurdles, slide under violet gates and steer around red walls and drones. Arrow keys mirror gestures. Gold chevrons launch the runner automatically across a 24 m gap. Steer in midair to follow the token trail. A collision ends the run unless a protective ability is active.

## Worlds and routes

Choose Pixel Paradise, Circuit City, Overclock Foundry, Frozen Cache, Cosmic Core or Danger Zone on the runner screen. Each 360 m sector advances to the next world with a new score, palette and scenery. After Danger Zone the tour returns to Pixel Paradise. Music and effects have separate switches. The Web Audio music scheduler runs only during gameplay.

The first run teaches jumping, sliding and lane changes. After the opening sector or on a retry after passing the first hurdle, the run seed determines loop and ramp ordering, spacing, banking, hazards and token lanes. Course geometry is independent of draw order. The simulation advances at 60 Hz. Flight progress depends on distance so speed changes preserve the landing point.

## Abilities and rewards

Collect 20 tokens to enable Overdrive. Double tap, press the meter or hit Space for five seconds of protection, speed and automatic token collection. Bit gets 6.25 seconds. Magic attracts neighboring tokens, Jumper can jump once in midair, and Toby survives one collision per run. The blue shield absorbs one hit before Toby's dash. The pink magnet attracts tokens for seven seconds. Double chevrons grant four seconds of protected speed.

Three missions track cumulative distance, tokens and power-ups across runs. Each pays automatically once. Completing a set starts another with six cycling difficulty tiers. Tokens, progress, best distance, preferences and unlocks persist locally. Magic costs 600, Jumper 1,200 and Toby 2,000. The first mission set and one daily clear together pay 610 tokens. Free trials cannot bank tokens, advance missions or set records. No real money or account.

## Character animation

Each runner has 24 stride frames, 20 flight frames and 20 slide frames in one transparent WebP atlas rendered from an articulated 3D model. Six recovery ticks bring the runner upright without extending protection or blocking the next input. The render source lives in tools/overdrive.

Run the simulation checks with `node --test tests/bit-overdrive.test.mjs`.

## World Tour

The gold World Tour button opens six fixed time trials, one per world. Select a runner before opening the tour. Finish a stage to open the next. Each stage stays in a single environment and keeps its best time and highest star count independently. The three stars reward finishing, reaching the token goal at the finish, and finishing without a shield or shadow save. Each increase of one star pays 100 tokens once. A perfect tour earns 1,800 bonus tokens. Free runner trials allow practice on available stages without saving results or rewards. Endless mode remains available in every world.

### Legendary rematches

Finish any normal stop with at least one star to unlock that same stop on the Legendary tab, including past clears. Each rematch uses a new fixed route with one extra 360 m sector, a higher token goal, faster straightaways and a faster, longer boss pattern. Legendary boss practice unlocks alongside its race. Legendary times and stars are separate, with another 100 tokens per new star (1,800 total). Normal progression never requires a rematch. Legendary skins and runner challenges are independent.

### Danger Zone

Beat Cosmic Core to open the volcanic sixth stop. Clear Danger Zone for its Legendary rematch. The normal race spans 2,214 m with 43 aliens and 12 boss waves. Legendary spans 2,694 m with 62 aliens and 16 waves. Infernox guards the finish. Evade its attacks to return pulses.

Collect a winged star to load three Star Blaster charges. An alien in your lane within 8 m triggers one automatic blast that clears its entire pack. Each alien scores 100 base points and pays one bonus token outside trials. Bonus tokens do not count toward track goals. Without charges, steer through open lanes or use Overdrive. Full-width packs follow a refill opportunity. The blaster only works in Danger Zone before the boss. Endless mode also includes this world.

## Tour bosses

Each tour stage extends its original route with a straight boss section. Clawbyte sends surf crests, Voltwing sweeps neon beams, Kiln King alternates furnace waves, Frostfeather seals lanes with ice and Orbitron combines all three input types. Enter the green lane for a wall. For a jump or slide, act when the cue turns gold. Every survived wave returns a pulse and removes one diamond. Shields, shadow dash and Overdrive still work. Finish times on shorter pre-boss courses do not compete with new times. Previously earned stars remain credited.

World Tour → Boss practice opens all six encounters directly, without banking progress or requiring previous clears. Endless runs never spawn bosses.

## Upgrades

Spend earned tokens on permanent improvements shared by owned runners. Five levels cost 50, 125, 250, 450 and 750 tokens each. Each level adds half a second to Overdrive, one second to Magnet, 20% to collected token payouts or two starting charge points, depending on the upgrade. Shield cell earns a shield after 60 tokens without one at level one, dropping by 10 tokens per additional level. Trials and boss practice use base stats. Bonus tokens do not count toward mission or tour goals. Runner sprites are pre-rendered in Blender, with no extra runtime dependencies.

## Track artwork

The game uses one transparent Blender atlas for obstacles, tokens, power-ups, marker lights and trackside scenery. Orange chevrons point up for a jump and purple chevrons point down for a slide. A white or red X calls for a lane change. Blue shields, pink magnets and green double arrows identify pickups. The renderer banks barriers with the road and draws animated boss effects over the same silhouettes.

## Legendary skins

Open Skins to preview Retro Gold for Bit, Supernova for Magic, Thunderstorm for Jumper or Crimson Shadow for Toby. Free trials include locked runners and award no progress. Each skin costs 500 earned tokens once its runner is owned. A confirmed purchase equips it immediately. Switch between the original and legendary look at no cost. Each runner remembers the selection across runs, World Tour and boss practice. Portraits, materials and trails are cosmetic.

## Tricks and scoring

Tap, swipe diagonally upward or press T while airborne with at least 18 ticks remaining. Gold ramps work too. Each flight allows one trick. A normal downward slide cancels it. Jumper can still double jump. Landing awards 200 base points and two tokens. The signature moves are Bit Roll, Wheel Flip, Pulse Corkscrew and Shadow Somersault.

An obstacle cleared by jumping, sliding or leaving the threatened lane in the last 36 ticks awards 100 points. A successful escape in the final nine ticks awards 250 points and one token instead, provided a jump or slide was not already clearing the obstacle. An entire row scores only once. Invulnerable passes earn no dodge points. Link actions within 210 ticks (3.5 seconds) to raise the multiplier by one per move up to five. A collision breaks the chain even if a shield or shadow saves the runner.

The multiplier affects points only. Bonus tokens go directly to the wallet and never advance pickups, missions or tour stars. Trials and practice award no currency or records. Endless mode saves best points separately from distance.

## Challenges

The daily sprint is a 360 m course with a rotating objective. The route, world and goal are determined by the local calendar date. The first successful finish pays 250 tokens. Replays can improve the day's time. The next course opens at local midnight. Runs already in progress keep their starting date.

Each legendary course is 360 m. Bit must activate Overdrive, Magic collects 30 track tokens, Jumper lands three tricks after double jumps, and Toby earns two near misses without a save. Finish the course and meet the goal in the same run to unlock an animated crown. Crown visibility is saved per runner and can be toggled in the challenge briefing. Locked runners can practice with the crown for free without keeping any rewards. Challenge results are separate from World Tour and Endless records.

## Release notes

The menu defers loading the track props, tricks and individual animation sheets until play. Only the active runner sheet is retained between runs. Sound effects and music can be toggled independently from pause. Results include the change in the wallet and advice for the obstacle that ended an endless run.
