import { CONFIG, STARTERS, ROOMS } from '../assets/data.mjs';
import { advance, befriend, buyRoom, newCafe, placeDecor } from '../code.js';

const seconds = 70 * 60;
const samples = Array.from({ length: 100 }, (_, index) => {
  let cafe = newCafe({ seed: index, starter: STARTERS[index % STARTERS.length] });
  cafe = placeDecor(cafe, 'ground', 2, CONFIG.starterDecor);
  const timing = {};
  for (let time = 1; time <= seconds; time++) {
    cafe = advance(cafe, time * 1000);
    for (const visitor of cafe.visitors) cafe = befriend(cafe, visitor.id);
    for (const room of ['garden', 'espresso', 'terrace']) {
      if (!cafe.rooms[room] && cafe.level >= ROOMS[room].level && cafe.coins >= ROOMS[room].cost) {
        cafe = buyRoom(cafe, room);
        timing[room] = time;
      }
    }
    if (timing.terrace) break;
  }
  return timing;
});

for (const room of ['garden', 'espresso', 'terrace']) {
  const times = samples.map(sample => sample[room]).filter(Boolean).sort((a, b) => a - b);
  console.log(ROOMS[room].name, {
    unlocked: times.length, medianLiveSeconds: times[Math.floor(times.length / 2)], slowestLiveSeconds: times.at(-1),
  });
}
