import { RESET_DELAY, createRound } from '../../carts/buzz-in/code.js';

const $ = id => document.getElementById(id);
const stage = $('stage');
const round = createRound();
let audio;
let playing = false;

function wakeAudio() {
  try {
    // Safari otherwise mutes Web Audio when the ring switch is on silent.
    if (navigator.audioSession) navigator.audioSession.type = 'playback';
    audio ??= new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state !== 'running') audio.resume().catch(() => {});
  } catch { /* The screen still shows who buzzed. */ }
}

function sound(side) {
  wakeAudio();
  if (!audio) return;
  const now = audio.currentTime;
  const gain = audio.createGain();
  gain.gain.setValueAtTime(0.35, now);
  gain.gain.setValueAtTime(0.35, now + 0.55);
  gain.gain.linearRampToValueAtTime(0, now + 0.7);
  gain.connect(audio.destination);
  // Each side has its own pitch, so the host can hear who won.
  const pitch = side === 'red' ? 185 : 311;
  for (const ratio of [1, 1.012, 1.5]) {
    const tone = audio.createOscillator();
    tone.type = 'sawtooth';
    tone.frequency.value = pitch * ratio;
    const level = audio.createGain();
    level.gain.value = 0.4;
    tone.connect(level).connect(gain);
    tone.start(now);
    tone.stop(now + 0.7);
  }
}

async function keepAwake() {
  try {
    await navigator.wakeLock?.request('screen');
  } catch { /* Low power mode can refuse. */ }
}

async function fillScreen() {
  try {
    await document.documentElement.requestFullscreen?.({ navigationUI: 'hide' });
    await screen.orientation?.lock?.('landscape');
  } catch { /* The page also works in a normal browser window. */ }
}

$('go').addEventListener('click', () => {
  playing = true;
  stage.dataset.state = 'ready';
  $('start').hidden = true;
  wakeAudio();
  keepAwake();
  fillScreen();
});

for (const element of document.querySelectorAll('.side')) {
  // Buzz on contact, not on release. The browser delivers touches in the order they landed.
  element.addEventListener('pointerdown', event => {
    const { side } = element.dataset;
    if (!playing || !round.buzz(side, event.timeStamp)) return;
    stage.dataset.state = side;
    $('result').textContent = side === 'red' ? 'Red buzzed first' : 'Blue buzzed first';
    sound(side);
    navigator.vibrate?.(200);
    setTimeout(() => { $('reset').hidden = false; }, RESET_DELAY);
  });
}

function reset(event) {
  if (!round.reset(event.timeStamp)) return;
  stage.dataset.state = 'ready';
  $('result').textContent = '';
  $('reset').hidden = true;
}
// A resting hand suppresses click for a second finger, so Reset also listens for contact.
$('reset').addEventListener('pointerdown', reset);
$('reset').addEventListener('click', reset);

document.addEventListener('contextmenu', event => event.preventDefault());
// Older iOS versions ignore touch-action: none for some gestures.
stage.addEventListener('touchmove', event => event.preventDefault(), { passive: false });
document.addEventListener('visibilitychange', () => {
  if (playing && !document.hidden) keepAwake();
});
