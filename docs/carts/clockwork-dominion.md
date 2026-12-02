# Clockwork Dominion

Clockwork Dominion is the portrait-first NOVA Mobile edition of the NOVA-16 incremental game. Open it from the Build
shelf or at `play/clockwork-dominion/`. The [original game](https://github.com/orlando008/fanstasy-console/blob/main/docs/carts/clockwork-dominion.md)
defines the three acts, economy, inventions, gear riddles, milestones, and endings.

## Playing on mobile

Tap a panel to open it. Tap a purchase or invention directly, and use the plus and minus controls to adjust its
values. Hold either adjustment button to repeat it. Marco's hand stays within reach while the ledger scrolls.
Tap or hold the hand to make cogs, wind springs, or launch moths, depending on the act.

In the Workshop, buy brass and build tinkers. As the town falls asleep, manage a chain of diggers, foundries, and
cog mills driven by stored spring power. In the Orrery, allocate moth blueprints and wind up the stars while
protecting the swarm from the Rust. The final choice leads to one of two endings. New cycles offer an invention
as a gift, a production bonus, and a changed rule.

The game saves every ten seconds of play, after purchases and story decisions, and when leaving the page.
Simulation advances in 100 ms steps during active play. Menus, story scenes, hidden tabs, and closed pages pause
the workshop. The mobile save is independent of the NOVA-16 cart's save.

## Assets and sound

The three illustrated scenes reinterpret the original workshop, globe, and orrery. The music uses the
[original NOVA-16 scores and public-domain arrangements](https://github.com/orlando008/fanstasy-console/blob/main/carts/src/clockwork-dominion/scores/SOURCES.md),
including Marco's theme. The Workshop uses a music box and plucked strings, the World uses plucked strings and
cello, and the Orrery uses glass chimes, soft piano, and strings. The room and hall reverbs are synthesized in
Web Audio. Music, effects, and automatic scene advancement have independent settings.

The cart carries the original story, inventions, milestone names, shot order, and dialogue in `assets/book.json`.
Its runtime is independent of the NOVA-16 console. The browser hosts the touch ledger and uses the cart's fixed-step
simulation for the economy and all story triggers.
