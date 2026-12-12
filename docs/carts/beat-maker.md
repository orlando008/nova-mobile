# Beat Maker

Beat Maker is a portrait step sequencer. Pick an instrument, tap the squares where it should play, press play, and download the result as a WAV file. It opens in a simple mode with seven instruments and one 16-step pattern. An **Advanced** switch in the header adds patterns, a song chain, chords, a mixer, and MIDI export. Every sound is synthesized in code, so there are no samples to license and every track a player makes is theirs to use anywhere.

## Simple mode

- **Transport.** Play/stop, tempo − and + (hold to change quickly), and the BPM readout, which opens a tempo sheet with a slider, tap tempo, and presets. The **Sound** button picks one of four kits.
- **Instruments.** Kick, Snare, Clap, Hi-hat, Open hat, Perc, and Bass. Each row shows a mini view of its pattern and flashes when it plays. Tapping a row selects it and plays its sound.
- **Pads.** A 4×4 grid of the selected instrument's 16 steps. Each row is one beat, counted 1 e & a. A tap adds or removes a hit. On Bass, a tap adds the last note picked (the key's root at first).
- **Dock.** **Beats** (save, open, starters, share link), **🎲 Surprise** (a random beat in a random kit, which starts playing), and **Download**.
- If Advanced-only instruments are playing (from a starter or a shared link), a line under the instruments says so.

## Live Pads

Choose **Live Pads** or open the game with `#live`. The top two rows play chords and bass notes in the current key and scale. The bottom two rows play eight drum sounds from the selected kit. Tap with multiple fingers or use the corresponding keyboard rows (1234, QWER, ASDF, ZXCV). A spectrum shows the live mix. The strip below it shows the steps in the current loop.

- **Play** loops the selected pattern, even if the song chain is selected in Steps. Practice over it without changing the beat. The mixer still applies. Muted pads are unavailable.
- **Record** starts the loop if needed and adds hits to the nearest sixteenth, following swing. Replaying a drum on the same step keeps the hit. A new note on the same bass or chord step replaces that note. **Done** keeps the take and leaves the loop running.
- **Roll** repeats held drum pads on sixteenths. **Click** plays a metronome for timing. The click stays out of the download.
- **Undo** restores the pattern before the most recent take. Up to 16 takes can be undone during the current Live Pads session. Opening a sheet or stopping playback ends recording. Leaving Live Pads or replacing the beat clears undo history.
- **Steps** returns to the sequencer with the recorded notes in place. Use Advanced to edit the extra instruments, change the scale or select another pattern. Recordings use the regular beat format for saves, share links, WAV and MIDI.

## Advanced mode

- **Groove and sound** panel: swing (up to 50%), key, scale (minor, major, Dorian, pentatonic), 16 or 32 steps, room (reverb), lo-fi (lowpass and saturation), and volume.
- **Patterns A–D**, each with copy and clear. A dot marks patterns with hits, and a ring marks the one playing.
- **Song chain**: up to 16 patterns in order. Tap a chip to remove it, or **+** to add the current pattern. **Loop pattern** or **Play song** sets what the play button plays.
- **More instruments**: Tom, Crash, and Chords, plus **M** (mute) and **S** (solo) buttons on every row.
- **Instrument settings**: volume, left/right pan, mute, solo, quick fills (every beat, off-beats, eighths, sixteenths), shift one step earlier or later, and clear.
- **Hold a pad** to set its loudness (soft, normal, accent) and, on Bass and Chords, its note or chord from the scale. Chord names follow the scale (for example Am, C, B°).

## Sounds

| Kit | Tempo | Character |
| --- | --- | --- |
| Boom Bap | 90 | Dusty drums, shaker, warm bass and electric-piano chords |
| Trap | 140 | 808 kick and sub bass, crisp hats, rim |
| House | 124 | Punchy kick, big clap, cowbell, acid bass, organ stabs |
| Arcade | 150 | Square-wave drums, blips, chip bass and chip chords |

The Perc row is named after the kit's percussion sound (Shaker, Rim, Cowbell, Blip). Changing the kit keeps the beat. A closed hat cuts off a ringing open hat. Bass and chord notes hold until the next note on their row (at most half a bar for bass and a bar for chords).

Starter beats: Boom Bap, Trap, House, Reggaeton, Rock, Funk, Lo-fi, and Arcade.

## Downloads

- **WAV** (16-bit stereo, 44.1 kHz) is the main format. It plays on every phone and computer and imports into any music app at full quality. MP3 would need an encoder library, which the console doesn't allow. The track is rendered offline with the same audio graph the app plays live, so the file sounds like what the player heard. The reverb tail rings out at the end, and the mix is scaled down if it would clip.
- Simple mode offers 4, 8, or 16 bars of the current pattern. Advanced mode offers the pattern or the song, 1, 2, 4, or 8 times through, and an optional **loop-ready** file: exactly the loop's length, with the tail folded back onto the start so it repeats seamlessly.
- Download is two taps: **Make my track**, then **Save WAV file** (or **Share…** where the browser can share files, since sharing needs a fresh tap).
- **MIDI** (Advanced): a format 0 file with drums on channel 10 as General MIDI notes, bass on channel 1, and chords on channel 2, at the beat's tempo and swing. Muted rows are left out.

## Saving and sharing

The current beat, the My beats library, the mode, and the selected row and pattern are saved in the browser. Opening another beat, a starter, a surprise, or a shared link first saves unsaved changes to My beats, so nothing is lost. **Copy link** puts the whole beat in the link's `#beat=` fragment as URL-safe base64 JSON. Opening the link asks before replacing the current beat. Invalid links are ignored with a message.

## Code

- `carts/beat-maker/code.js`: the beat model and its sanitizer (`readBeat`), editing helpers, timing and swing, starters, the seeded random beat, the synthesizers, the reverb impulse, and the WAV, MIDI, and share-link encoders. It is pure and runs in Node.
- `play/beat-maker/audio.mjs`: the Web Audio graph (per-row gain, pan, and reverb send, then lo-fi filter, saturation, a glue compressor, and volume), a lookahead scheduler for live play, and the offline renderer for WAV export.
- `play/beat-maker/live.mjs` handles pad mapping, timing and take history.
- `play/beat-maker/beat-maker.mjs`: the interface, storage, sheets, and gestures.
- `tests/beat-maker.test.mjs`: sanitizing, starters, timing and swing, note holds, WAV and MIDI headers, share-link round trips, seeded random beats, synth output levels, and loop-ready mixing.
