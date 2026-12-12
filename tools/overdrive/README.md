# Bit Overdrive animation source

The game loads only the four finished transparent WebP sheets. To reproduce them from the repository root, use Blender 4.3 with CPU Cycles and Python with Pillow.

```bash
rows=$(mktemp -d)
blender -b -t 8 --python-exit-code 1 -P tools/overdrive/studio.py -- "$rows" {0..31}
python tools/overdrive/pack.py "$rows"
node tools/verify.js --fix
```

Each runner occupies eight rows, with Bit first, followed by Magic, Jumper and Toby. Pass row 32 by itself to inspect one run and one slide pose per character. The game reads cells left to right, top to bottom. Frames 0–23 cycle through one stride, 24–43 follow the jump, and 44–63 cover slide entry and hold. Recovery reverses the first six slide frames. The models are built for the rear camera, so the selection portraits stay separate.

## Track art

Run these commands separately to update the track objects. The packer checks all sixteen cells for clipping before encoding.

```bash
blender -b -t 8 --python-exit-code 1 -P tools/overdrive/props.py -- "$rows/props.png"
python tools/overdrive/pack_props.py "$rows/props.png"
node tools/verify.js --fix
```

The 384 px cells hold a hurdle, gate, wall, drone, token, shield, magnet, rush, island, skyline, foundry, crystals, planet, flag, beacon and tilted token. The renderer adds rotors, contact shadows and boss effects during play.

## Legendary runners

Use a separate temporary directory for the alternate materials. The frame order matches the original animations.

```bash
skins=$(mktemp -d)
blender -b -t 8 --python-exit-code 1 -P tools/overdrive/studio.py -- "$skins" --legendary {0..31}
python tools/overdrive/pack.py "$skins" --legendary
node tools/verify.js --fix
```

The four skin portraits are standalone illustrations. The game loads each alternate pose sheet on demand and draws the particle trails in motion.mjs.

## Aerial tricks

Run these commands from the repository root. The atlas contains two eight-frame rows per runner, with the four original outfits followed by the four legendary outfits. The extra visor geometry is visible during flips.

```bash
frames=$(mktemp -d)
blender -b -t 8 --python-exit-code 1 -P tools/overdrive/tricks.py -- "$frames"
python tools/overdrive/pack_tricks.py "$frames"
node tools/verify.js --fix
```
