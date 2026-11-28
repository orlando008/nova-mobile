# Gaffer's Gauntlet

Gaffer's Gauntlet is a portrait score-attack puzzle set in a glassblower's workshop. Launch a bead of molten glass and cover as much of the playfield as possible with stained-glass bubbles.

## Controls

Press anywhere in the launcher area and hold to charge. Drag left or right to turn the blowpipe, then release to fire. The glowing blowpipe muzzle shows the angle. The far-left gauge cycles from empty to full and back while you hold. Releasing uses the power at that point in the cycle. Turn on Easy Mode in the Workshop menu to see a landing marker while you aim. It follows the shot through ricochets and shows an X if the bead would hit a bubble. The setting is off by default and saved locally. A canceled touch or a pause clears the charge.

## Rules

- The bead travels along the blowpipe's angle and ricochets off the frame and the square firebricks. The charge held at release sets the travel distance, including any distance after a bounce.
- The landing point becomes the center of a circle. Its centered radius readout counts up as it expands. Growth stops at the closest edge of the frame, a square firebrick, or another bubble.
- A bead that stops against the frame, a firebrick, or a bubble eases straight away from it, by about a bead's width at most, so it has room to grow. A bead wedged into a gap too narrow for any bubble is spent, and the workshop flashes “No room to grow.” In Easy Mode the landing marker shows an X for a spent shot. A bead that hits an existing bubble shatters it and ends the run if no mulligans are available.
- Each run starts with zero mulligans. When a bubble finishes growing, the player earns one for each new 15-point milestone reached in coverage. Mulligans accumulate in the scorecard. The game automatically spends one to cancel a shot that hits a bubble, preserving every bubble and the current score.
- The score is the sum of the bubble areas divided by the playfield's full area. The final score uses the coverage at the instant before the shatter. The best score is stored locally.
- Retry board reuses the firebrick pattern. New board selects a new seed. Colors cycle through five distinct hues, and the bead takes on the next bubble's hue.

## Challenges

Share board in the Workshop menu makes a link to the current seed. Share challenge on the result screen adds that run's coverage as the score to beat. The link opens the same brick layout and shows the target during play. A challenge is beaten only by a higher displayed score. Retry board keeps the challenge target, and New board starts a fresh board. Challenge links use the site that generated them, so preview links last while the preview is published.

## Presentation

Backlit sapphire, amethyst, emerald, ruby, and gold stained glass sits in a bronze-framed kiln. The launcher is a brass-mounted blowpipe with a molten-glass charge column. An expanding glass swell rises in pitch, finished glass rings softly, and a shatter breaks into the tinkle of falling shards. Earning or using a mulligan flashes “Mulligan Earned!” or “Mulligan Save!” for one second, with a distinct chime for each. Sound effects can be muted from the workshop menu.

The cart uses the shared worker, fixed ticks, pointer input, and WebGL and Canvas renderers. A recording includes the starting board seed and reproduces the shot, growth, score, and shatter state tick for tick. The browser presents the radius labels, launcher angle, audio cues, and controls from the worker's reported state.
