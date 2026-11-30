import { CONFIG as C, STARTERS, SPECIES, STATIONS, ROOMS, DISHES, DECOR, TOWNSFOLK, TYPE_COLORS, GOLDEN_SIGN } from '../../carts/novamon-cafe/assets/data.mjs?v=3';
import {
  bestFit, staffPosition, appealFor, decorAvailable, upgradeCost, friendshipLevel, treatAvailability,
  dishInfo, dishUnlocked, menuDishes, isNight, missingIngredients, goldenProgress,
} from '../../carts/novamon-cafe/code.js?v=3';

export const assets = '../../carts/novamon-cafe/assets/';
export const esc = value => String(value).replace(/[&<>"']/g, char =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const money = value => value.toLocaleString('en-US') + ' coins';
const data = (key, value) => ' data-' + key + '="' + esc(value) + '"';
const heading = (name, subtitle = '') => '<header class="page-heading"><h1>' + name + '</h1>' +
  (subtitle ? '<p>' + subtitle + '</p>' : '') + '</header>';
const art = (dir, id, className, lazy = false) => '<img class="' + className + '" src="' + assets + dir + '/' + id +
  '.webp" alt="" draggable="false"' + (lazy ? ' loading="lazy"' : '') + '>';
export const monArt = (id, lazy) => art('mons', id, 'mon-art', lazy);
const foodArt = id => art('food', id, 'food-art');

export function btn(action, text, { attrs = '', className = '', disabled = false } = {}) {
  return '<button type="button" data-action="' + action + '" class="' + className + '"' + attrs +
    (disabled ? ' disabled' : '') + '>' + text + '</button>';
}

const typeBadge = type => '<span class="type" style="--type:' + TYPE_COLORS[type] + '">' + type + '</span>';
const price = coins => '<span class="price">' + money(coins) + '</span>';
function decorArt(id) {
  const { art: asset, hue } = DECOR[id];
  if (asset.startsWith('daily-') || id === GOLDEN_SIGN) {
    return '<img class="food-art" src="' + assets + 'decor/' + asset + '.webp" alt="" draggable="false"' +
      (hue ? ' style="filter:hue-rotate(' + hue + 'deg)"' : '') + '>';
  }
  return /^[a-z-]+$/.test(asset) ? foodArt(asset) : '<span class="emoji-art" aria-hidden="true">' + asset + '</span>';
}

const nightScenes = new Set(['lounge', 'upper', 'rooftop']);

export function title(hasCafe) {
  return '<section class="welcome"><h1 class="sr-only">Novamon Café</h1><img class="poster" src="' + assets +
    'poster.png" alt="" width="1200" height="630"><div class="title-body"><p>Make a home for your mons in a cozy meadow café.</p>' +
    btn(hasCafe ? 'continue' : 'start', hasCafe ? 'Open the café' : 'Choose a starter', { className: 'primary' }) +
    btn('how', 'How to play', { className: 'secondary' }) + '</div></section>';
}

export function starters() {
  const tasks = { embercub: 'Bake at the Oven', tidal: 'Brew at the Tea bar', mosshell: 'Brew tea and tend the Garden' };
  return heading('Choose a starter', 'Your first mon helps serve the café’s opening orders.') + '<div class="starters">' +
    STARTERS.map(id => {
      const mon = SPECIES[id];
      return btn('choose', monArt(id) + '<span><b>' + mon.name + '</b>' + typeBadge(mon.type) + '<small>' +
        tasks[id] + '</small></span><span aria-hidden="true">›</span>', { className: 'starter-card', attrs: data('mon', id) });
    }).join('') + '</div>';
}

export function opening(cafe) {
  if (!cafe.tutorial.placed) {
    return '<strong>Welcome to the café</strong><p>Your starter is making its first orders. Put your Meadow Teacups on the table.</p>' +
      btn('tutorial-decor', 'Place the teacups', { className: 'soft' });
  }
  if (!cafe.tutorial.befriend) {
    const visitor = cafe.visitors.find(entry => entry.tutorial);
    if (visitor) return '<strong>Patchpuff came to visit!</strong><p>' +
      (visitor.requested ? 'The kitchen is making its dish.' : 'Serve its dish to invite it to join your staff.') + '</p>' +
      (!visitor.requested ? btn('visitor', 'Greet Patchpuff', { className: 'soft', attrs: data('id', visitor.id) }) : '');
    return '<strong>Watch your first orders</strong><p>Patchpuff will stop by after a customer has been served.</p>';
  }
  if (!cafe.rooms.garden) {
    return '<strong>Open the Garden Patio</strong><p>Reach café level 2 and earn ' + money(ROOMS.garden.cost) + ' to add a garden.</p>' +
      btn('room', 'See the Garden Patio', { className: 'soft', attrs: data('room', 'garden') });
  }
  if (!cafe.stations.garden.slots.some(Boolean)) {
    return '<strong>Grow your first berries</strong><p>Assign a mon to the Garden. Berries and herbs unlock more dishes.</p>' +
      btn('station-staff', 'Choose a gardener', { className: 'soft', attrs: data('station', 'garden') });
  }
  return '';
}

export function scene(cafe) {
  const stages = Object.keys(cafe.rooms).reverse().map(id =>
    '<section class="room-scene scene-' + id + '" aria-label="' + ROOMS[id].name + '" style="--room:url(' + assets +
    'rooms/' + id + '.webp)' + (nightScenes.has(id) ? ';--night-room:url(' + assets + 'rooms/' + id + '-night.webp)' : '') +
    '"><h2 class="wood-sign">' + ROOMS[id].name + '</h2>' +
    '<div class="scenery-decor">' + cafe.rooms[id].decor.map((piece, i) => piece ?
      '<span class="scene-decor decor-' + ROOMS[id].slots[i] + ' slot-' + i + '">' + decorArt(piece) + '</span>' : '').join('') +
    '</div><div data-live="customers-' + id + '"></div><div data-live="stations-' + id + '"></div>' +
    (id === 'ground' ? '<div class="bench" data-live="rest"></div><div class="visitors" data-live="visitors"></div>' : '') +
    '</section>').join('');
  return '<h1 class="sr-only">Your café</h1><div class="cafe-scene' + (cafe.golden ? ' golden-cafe' : '') + '">' + stages + '</div>' +
    '<div class="opening" data-live="opening"></div><div data-live="daily"></div><section class="service" aria-label="Café activity" data-live="service"></section>';
}

export function liveStations(cafe, room) {
  return ROOMS[room].stations.map(id => {
    const station = cafe.stations[id];
    const info = STATIONS[id];
    const queue = cafe.orders.filter(order => dishInfo(cafe, order.dish)?.station === id);
    const cook = queue.find(order => order.worker) ?? queue[0];
    const group = station.slots.filter(member => member && !cafe.mons[member].resting);
    const kitchen = id === 'garden' ? 'Grows berries and herbs' : id === 'delivery' ? 'Takes orders to go' : '';
    const current = cook ? dishInfo(cafe, cook.dish) : null;
    const missing = cook ? missingIngredients(cafe, cook) : [];
    const bubble = cook ? btn('rush', foodArt(current.art) + (missing.length ? '<span>Needs ' + missing.join(' + ') + '</span>' :
      cook.worker ? '<progress aria-label="Cooking progress" max="' + current.time + '" data-order="' + cook.id +
      '"></progress>' : '<span>Queued</span>'), { className: 'order-bubble', attrs: data('id', cook.id) +
        ' aria-label="' + (cook.rushed ? 'Rushed ' : 'Rush ') + esc(current.name) + '"' }) : '';
    return '<div class="scene-station station-' + id + '"><div class="working-mons">' +
      group.map(mon => btn('mon', monArt(mon), { className: 'scene-mon' + (friendshipLevel(cafe.mons[mon]) === C.friendshipLevels.length ? ' golden-apron' : ''), attrs: data('mon', mon) +
        ' aria-label="' + esc(cafe.mons[mon].nickname) + '"' })).join('') + '</div>' +
      (id === 'lounge' && !isNight(cafe) && !bubble ? '<span class="order-bubble empty daylight">Opens at night</span>' :
        bubble || (!group.length ? btn('station-staff', 'Assign',  { className: 'order-bubble empty', attrs: data('station', id) }) : '')) +
      '<span class="station-sign" title="' + kitchen + '">' + info.name + '</span></div>';
  }).join('');
}

export function liveCustomers(cafe, room) {
  const rooms = Object.keys(cafe.rooms);
  const offset = rooms.slice(0, rooms.indexOf(room)).reduce((total, id) => total + ROOMS[id].tables, 0);
  const guests = room === 'cellar' ? cafe.customers.filter(customer => customer.group) :
    cafe.customers.filter(customer => !customer.toGo && !customer.group).slice(offset, offset + ROOMS[room].tables);
  return guests.map((customer, index) => '<span class="customer customer-' + index + '" title="' + TOWNSFOLK[customer.person][0] + '">' +
    art('townsfolk', customer.person, 'guest-art') + '</span>').join('') +
    (room === 'terrace' ? cafe.customers.filter(customer => customer.toGo).slice(0, 1).map(customer =>
      '<span class="customer to-go" title="To-go customer">' + art('townsfolk', customer.person, 'guest-art') + '</span>').join('') : '');
}

export function liveVisitors(cafe) {
  return cafe.visitors.map(v => btn('visitor', monArt(v.mon) + '<span>' + (v.requested ? 'Cooking…' : SPECIES[v.mon].name) + '</span>', {
    className: 'scene-visitor', attrs: data('id', v.id),
  })).join('');
}

export function liveRest(cafe) {
  const resting = Object.keys(cafe.mons).filter(id => cafe.mons[id].resting);
  return resting.length ? '<span class="rest-label">Resting</span>' + resting.map(mon => btn('mon', monArt(mon), {
    className: 'rest-mon', attrs: data('mon', mon) + ' aria-label="' + esc(cafe.mons[mon].nickname) + '"',
  })).join('') : '';
}

export function service(cafe) {
  const smile = cafe.smiles.length ? Math.round(cafe.smiles.filter(Boolean).length * 100 / cafe.smiles.length) + '% smiles' : 'First orders';
  return '<div><b>' + cafe.records.served + '</b><span>Customers served</span></div><div><b>' + smile +
    '</b><span>Last ' + C.smilesMax + ' customers</span></div><div><b>' + Object.keys(cafe.mons).length + ' / ' + Object.keys(SPECIES).length +
    '</b><span>Mons befriended</span></div>';
}

export function staffScreen(cafe, selected, requested) {
  const assigned = id => staffPosition(cafe, id);
  const selections = Object.keys(cafe.mons).map(id => {
    const mon = cafe.mons[id];
    const position = assigned(id);
    return btn('select-staff', monArt(id) + '<strong>' + esc(mon.nickname) + '</strong><small>' +
      (position ? STATIONS[position.station].name : 'Meadow') + '</small>', {
      attrs: data('mon', id) + ' aria-pressed="' + (selected === id) + '"',
      className: 'roster-mon',
    });
  }).join('');
  return heading('Staff', selected ? 'Tap a slot for ' + esc(cafe.mons[selected].nickname) + '.' : 'Drag a mon to a slot, or tap a mon and then a slot.') +
    '<div class="roster">' + selections + '</div><div class="assignments">' + Object.entries(cafe.stations).map(([id, station]) =>
      '<section class="station-row' + (requested === id ? ' requested' : '') + '"><h2>' + STATIONS[id].name +
      '</h2><p>Best fit · ' + STATIONS[id].types.join(', ') + '</p><div class="slots">' + station.slots.map((member, slot) =>
        btn('assign-slot', member ? monArt(member) + '<span><strong>' + esc(cafe.mons[member].nickname) + '</strong><small>' +
        (cafe.mons[member].resting ? 'Resting' : bestFit(member, id) ? '★ Best fit' : 'Assigned') + '</small></span>' : '＋ Assign a mon', {
          className: 'staff-slot' + (bestFit(selected, id) ? ' matching' : ''),
          attrs: data('station', id) + data('slot', slot) + ' data-drop',
        })).join('') + '</div></section>').join('') +
    btn('assign-slot', 'Move to Meadow', { className: 'secondary meadow-drop', attrs: ' data-drop' }) + '</div>';
}

export function monCard(cafe, id) {
  const mon = cafe.mons[id];
  const species = SPECIES[id];
  const job = staffPosition(cafe, id);
  const friendship = friendshipLevel(mon);
  const next = C.friendshipLevels[friendship];
  const floor = C.friendshipLevels[friendship - 1];
  const gift = treatAvailability(cafe, id);
  const note = gift.pending ? 'The kitchen is making this treat.' : gift.remaining
    ? 'Another treat in ' + Math.ceil(gift.remaining / 60) + ' min.'
    : gift.ready ? 'A treat restores energy and adds ' + C.treatXp + ' friendship.'
    : 'Needs a staffed ' + STATIONS[DISHES[species.favorite].station].name + ' serving this dish.';
  return {
    title: esc(mon.nickname),
    body: '<div class="mon-detail">' + monArt(id) + '<div>' + typeBadge(species.type) +
      '<p><b>' + species.style + '</b> · ' + (job ? STATIONS[job.station].name : 'Meadow') + '</p><p>Favorite · ' + DISHES[species.favorite].name +
      '</p><label>Energy <progress value="' + mon.energy + '" max="100"></progress></label></div></div>' +
      '<div class="friendship"><b>♥ Friendship ' + friendship + ' / ' + C.friendshipLevels.length + '</b>' +
      (next ? '<progress aria-label="Friendship progress" value="' + (mon.friendship - floor) + '" max="' + (next - floor) +
        '"></progress><small>' + mon.friendship + ' / ' + next + ' XP</small>' : '<small>Best friends · Golden apron</small>') +
      (friendship >= C.signatureLevel ? '<small>Signature dish · ' + esc(dishInfo(cafe, 'signature-' + id).name) + '</small>' : '') +
      '</div><p>' + note + '</p>' +
      btn('treat', 'Make a treat', { className: 'primary', attrs: data('mon', id), disabled: !gift.ready }) +
      '<div class="split">' + btn('staff-mon', 'Assign', { className: 'secondary', attrs: data('mon', id) }) +
      btn('rest', mon.resting ? 'Resting' : 'Rest', { className: 'secondary', attrs: data('mon', id), disabled: mon.resting || mon.energy >= C.restedAt }) + '</div>' +
      btn('rename', 'Rename', { className: 'secondary', attrs: data('mon', id) }),
  };
}

export function visitorCard(cafe, visitor) {
  const mon = SPECIES[visitor.mon];
  const dish = DISHES[visitor.dish];
  const team = cafe.stations[dish.station]?.slots.some(Boolean);
  const waitingForNight = dish.night && !isNight(cafe);
  return {
    title: mon.name + ' came to visit',
    body: '<div class="mon-detail">' + monArt(visitor.mon) + '<div>' + typeBadge(mon.type) + '<p>' + mon.style +
      '</p><p>' + mon.name + ' would love ' + dish.name + '.</p></div></div>' +
      '<div class="dish-choice">' + foodArt(visitor.dish) + '<strong>' + dish.name + '</strong></div>' +
      (visitor.requested ? '<p>The order is in the ' + STATIONS[dish.station].name + ' queue.</p>'
        : btn('befriend', 'Make it', { className: 'primary', attrs: data('id', visitor.id), disabled: !team || waitingForNight })) +
      (waitingForNight ? '<p>The Night Lounge serves this dish after sunset.</p>' : '') +
      (!team ? btn('station-staff', 'Assign someone to ' + STATIONS[dish.station].name, {
        className: 'secondary', attrs: data('station', dish.station),
      }) : ''),
  };
}

export function build(cafe) {
  return heading('Build', 'Add rooms, upgrade stations, and decorate to attract wild mons.') +
    '<div class="build-rooms">' + Object.entries(ROOMS).map(([id, room]) =>
      '<section class="build-room"><div class="build-banner" style="--room:url(' + assets + 'rooms/' + id + '.webp)"><h2>' +
      room.name + '</h2></div><div class="build-detail">' + (cafe.rooms[id] ?
        '<div class="build-slots">' + room.slots.map((kind, i) => btn('decor', cafe.rooms[id].decor[i] ?
          decorArt(cafe.rooms[id].decor[i]) + '<span>' + esc(DECOR[cafe.rooms[id].decor[i]].name) + '</span>' : '＋ ' + capitalize(kind), {
          className: 'decor-slot', attrs: data('room', id) + data('slot', i),
        })).join('') + '</div>' + room.stations.map(station => btn('upgrade', STATIONS[station].name + ' · Tier ' +
          cafe.stations[station].tier + ' ›', { className: 'secondary upgrade', attrs: data('station', station) })).join('')
        : btn('room', 'Level ' + room.level + ' · ' + money(room.cost), { className: 'primary', attrs: data('room', id) })) +
      '</div></section>').join('') + '</div>';
}

const capitalize = value => value[0].toUpperCase() + value.slice(1);

export function roomCard(cafe, id) {
  const room = ROOMS[id];
  return {
    title: room.name,
    body: '<img class="room-preview" src="' + assets + 'rooms/' + id + '.webp" alt="">' +
      '<p>' + [...room.stations.map(station => STATIONS[station].name), room.groups ? 'Group table' : room.tables + ' tables'].join(' · ') + '</p>' +
      (room.staffSeats ? '<p>Adds ' + room.staffSeats + ' seats to the staff room.</p>' : '') +
      (room.doubled ? '<p>Décor placed here gives double Dragon and Flying appeal.</p>' : '') +
      (cafe.level < room.level ? '<p>Unlocks at café level ' + room.level + '.</p>' : '') +
      btn('buy-room', 'Build for ' + money(room.cost), {
        className: 'primary', attrs: data('room', id), disabled: cafe.level < room.level || cafe.coins < room.cost,
      }),
  };
}

export function upgradeCard(cafe, id) {
  const cost = upgradeCost(cafe, id);
  return {
    title: STATIONS[id].name,
    body: '<p>Tier ' + cafe.stations[id].tier + ' · ' + cafe.stations[id].slots.length + ' staff slots</p>' +
      (cost === null ? '<p>This station is fully upgraded.</p>' : '<p>Add one staff slot and increase work speed by 20%.</p>' +
        btn('buy-upgrade', 'Upgrade for ' + money(cost), { className: 'primary', attrs: data('station', id), disabled: cafe.coins < cost })),
  };
}

function companionTypes(cafe) {
  const appeal = appealFor(cafe);
  return '<details class="appeal"><summary>Type appeal</summary><div>' + [...new Set(Object.values(STATIONS).flatMap(s => s.types))].map(type =>
    '<label>' + typeBadge(type) + '<meter min="0" max="' + C.visitAt.Tank + '" value="' + Math.min(C.visitAt.Tank, appeal[type]) +
      '" aria-label="' + type + ' appeal"></meter><b>' + appeal[type] + '</b></label>').join('') +
    '</div><p>Visitor thresholds · ' + Object.values(C.visitAt).join(' / ') + '</p></details>';
}

export function decorCard(cafe, id, slot) {
  const kind = ROOMS[id].slots[slot];
  const position = data('room', id) + data('slot', slot);
  const current = cafe.rooms[id].decor[slot];
  const pieces = Object.entries(DECOR).filter(([key, piece]) =>
    piece.slot === kind && piece.level <= cafe.level && (!piece.reward || decorAvailable(cafe, key) > 0));
  return {
    title: capitalize(kind) + ' decor',
    body: companionTypes(cafe) + (current ? btn('place-decor', 'Put ' + DECOR[current].name + ' in storage', { className: 'secondary', attrs: position }) : '') +
      '<div class="catalog">' + pieces.map(([key, piece]) => {
        const owned = decorAvailable(cafe, key);
        const boosts = Object.entries(piece.appeal).map(([type, boost]) => type + ' +' + boost).join(' · ');
        return '<article class="catalog-piece">' + decorArt(key) + '<div><strong>' + piece.name + '</strong><small>' + boosts +
          '</small></div>' + btn(owned ? 'place-decor' : 'buy-decor', owned ? 'Place' : money(piece.price), {
            attrs: position + data('decor', key), className: 'soft', disabled: !owned && cafe.coins < piece.price,
          }) + '</article>';
      }).join('') + '</div>',
  };
}

export function menu(cafe) {
  return heading('Menu', 'Choose what your customers can order.') +
    '<div class="pantry">' + ['berry', 'herb'].map(id => '<span>' + foodArt(id) + ' ' + cafe.pantry[id] + '/' + C.pantryMax + '</span>').join('') +
    '</div><ul class="menu-list">' + menuDishes(cafe).map(id => {
      const dish = dishInfo(cafe, id);
      const station = STATIONS[dish.station];
      const requirements = [];
      const enabled = dishUnlocked(cafe, id);
      if (cafe.level < dish.level) requirements.push('Unlocks at level ' + dish.level);
      if (!cafe.stations[dish.station]) requirements.push('Requires ' + ROOMS[station.room].name);
      if (enabled && dish.ingredients.length) requirements.push('Needs ' + dish.ingredients.join(' and '));
      if (dish.night) requirements.push('Served at night');
      if (dish.chef) requirements.push('Signature dish · ' + cafe.mons[dish.chef].nickname + ' cooks it');
      const picture = foodArt(dish.art);
      return '<li>' + (dish.chef ? '<span class="signature-art">' + picture + '</span>' : picture) +
        '<div class="menu-item"><strong>' + esc(dish.name) + '</strong><small>' +
        station.name + ' · ' + money(dish.price) + '</small>' +
        requirements.map(requirement => '<small class="menu-hint">' + esc(requirement) + '</small>').join('') +
        '</div><label class="toggle"><input type="checkbox" data-dish="' + id + '" aria-label="' +
        esc(dish.name) + ' on the menu"' + (cafe.menu[id] ? ' checked' : '') + (enabled ? '' : ' disabled') + '><i></i></label></li>';
    }).join('') + '</ul>';
}

export function awayCard(cafe, summary) {
  const minutes = Math.floor(summary.seconds / 60);
  const hours = Math.floor(minutes / 60);
  const duration = hours ? hours + 'h ' + minutes % 60 + 'm' : minutes ? minutes + ' min' : summary.seconds + ' sec';
  const dishes = Object.entries(summary.dishes).map(([id, count]) => {
    const dish = dishInfo(cafe, id);
    return dish ? '<li>' + foodArt(dish.art) + '<span>' + esc(dish.name) + '</span><b>×' + count + '</b></li>' : '';
  }).join('');
  const harvest = Object.entries(summary.grown).map(([id, count]) => '<li>' + foodArt(id) +
    '<span>' + (id === 'berry' ? 'Berries' : 'Herbs') + '</span><b>×' + count + '</b></li>').join('');
  return {
    title: 'While you were away',
    body: '<p>Your café kept working for ' + duration + ' away.</p>' +
      '<div class="away-totals"><div><strong>' + summary.served.toLocaleString('en-US') + '</strong><small>Customers</small></div>' +
      '<div><strong>' + summary.coins.toLocaleString('en-US') + '</strong><small>Coins</small></div>' +
      '<div><strong>' + summary.xp.toLocaleString('en-US') + '</strong><small>Café XP</small></div></div>' +
      (dishes ? '<details><summary>Dishes made</summary><ul class="away-list">' + dishes + '</ul></details>' : '') +
      (harvest ? '<details><summary>Garden harvest</summary><ul class="away-list">' + harvest + '</ul></details>' : '') +
      (summary.specials ? '<p>Daily Specials completed · ' + summary.specials + '</p>' : '') +
      (summary.rewards?.length ? '<p>New décor · ' + summary.rewards.map(id => DECOR[id].name).join(', ') + '</p>' : '') +
      cafe.visitors.map(visitor => '<div class="away-visitor">' + monArt(visitor.mon) + '<p><b>' +
        SPECIES[visitor.mon].name + '</b> is waiting by the door.</p></div>').join('') +
      btn('collect', 'Collect', { className: 'primary' }),
  };
}

export function dailyRibbon(cafe) {
  if (!cafe.daily || !cafe.tutorial.befriend) return '';
  const job = cafe.daily;
  return btn('daily', '<span><strong>Daily Special</strong><small>' + DISHES[job.dish].name + ' · ' + job.type +
    ' cook</small></span><span>' + (job.done ? '✓ Complete' : job.count + ' / ' + C.dailyCount) + '</span>', { className: 'daily-ribbon' });
}

export function dailyCard(cafe) {
  const { dish, date, type, count, done, reward } = cafe.daily;
  const job = DISHES[dish];
  return {
    title: 'Daily Special',
    body: '<div class="dish-choice">' + foodArt(dish) + '<strong>' + job.name + '</strong></div><p>Serve ' + C.dailyCount +
      ' to customers today, cooked by a ' + type + ' mon at the ' + STATIONS[job.station].name + '.</p>' +
      '<label class="daily-meter"><b id="daily-count">' + count + ' / ' + C.dailyCount +
      ' served</b><progress id="daily-progress" value="' + count + '" max="' + C.dailyCount + '"></progress></label>' +
      (done ? '<p class="award-note">Earned ' + (typeof reward === 'number' ? money(reward) : esc(DECOR[reward].name)) + '.</p>' :
        '<p>' + date + ' · Ends at local midnight. Orders served while you’re away count.</p>' +
        (!cafe.menu[dish] ? btn('offer-special', 'Put on the menu', { className: 'primary', attrs: data('dish', dish) }) : '') +
        btn('station-staff', 'Assign a ' + type + ' cook', { className: 'secondary', attrs: data('station', job.station) })),
  };
}

function goldenGoals(cafe) {
  const progress = goldenProgress(cafe);
  const goals = [[progress.level, C.levelXp.length, 'Café level'], [progress.mons, Object.keys(SPECIES).length, 'Mons'],
    [progress.friends, C.goldenFriends, 'Best friends']];
  return '<section class="book-goal"><h2>Golden Café</h2><div class="goals">' + goals.map(([value, max, label]) =>
    '<div><strong>' + value + ' / ' + max + '</strong><small>' + label + '</small></div>').join('') +
    '</div>' + (cafe.golden ? btn('golden', 'View your award', { className: 'soft' }) : '') + '</section>';
}

function bookRecords(cafe) {
  const records = cafe.records;
  return '<details class="book-records"><summary>Café records</summary><dl>' + [
    ['Customers served', records.served], ['Coins earned', records.coins], ['Best smile rate', records.bestSmiles + '%'],
    ['Daily Specials completed', records.dailies], ['Daily streak', records.dailyStreak],
  ].map(([label, value]) => '<div><dt>' + label + '</dt><dd>' + value.toLocaleString('en-US') + '</dd></div>').join('') + '</dl></details>';
}

const bookTabs = { mons: 'Mons', dishes: 'Dishes', decor: 'Décor' };

export function book(cafe, tab, missingOnly) {
  const tabs = '<div class="book-tabs" aria-label="Collections">' + Object.entries(bookTabs).map(([key, label]) =>
    btn('book-tab', label, { attrs: data('tab', key) + ' aria-pressed="' + (key === tab) + '"' })).join('') + '</div>';
  const filter = btn('book-missing', missingOnly ? 'Show all mons' : 'Show missing mons', {
    className: 'secondary', attrs: ' aria-pressed="' + missingOnly + '"',
  });
  const mons = () => filter + '<div class="book-grid">' + Object.entries(SPECIES).filter(([id]) =>
    !missingOnly || !cafe.mons[id]).map(([id, species]) => {
    const member = cafe.mons[id];
    const friend = member ? friendshipLevel(member) : 0;
    return btn(member ? 'mon' : 'missing-mon', monArt(id, true) + '<strong>' + (member ? esc(member.nickname) : species.name) +
      '</strong><small>' + (member ? (friend === C.friendshipLevels.length ? 'Best friends' : 'Friendship ' + friend) :
        species.type + ' appeal ' + C.visitAt[species.role]) + '</small>', {
      className: 'book-entry' + (member ? '' : ' silhouette'), attrs: data('mon', id),
    });
  }).join('') + '</div>' + (missingOnly && Object.keys(cafe.mons).length === Object.keys(SPECIES).length ? '<p>All mons befriended.</p>' : '');
  const dishRow = (id, dish, label) => '<li>' + foodArt(dish.art) + '<span><b>' + esc(dish.name) + '</b><small>' + label +
    '</small></span><b>' + (cafe.dishesMade[id] ?? 0).toLocaleString('en-US') + ' made</b></li>';
  const dishes = () => '<ul class="book-list">' + Object.entries(DISHES).map(([id, dish]) =>
    dishRow(id, dish, STATIONS[dish.station].name)).join('') + '</ul><h2 class="book-section">Signature dishes</h2><ul class="book-list">' +
    Object.entries(SPECIES).map(([mon, species]) => {
      const id = 'signature-' + mon;
      const dish = dishInfo(cafe, id);
      const base = DISHES[species.favorite];
      return dish ? dishRow(id, dish, STATIONS[dish.station].name)
        : dishRow(id, { ...base, name: species.name + '’s ' + base.name }, 'Unlocks at friendship ' + C.signatureLevel);
    }).join('') + '</ul>';
  const decor = () => '<ul class="book-list">' + Object.entries(DECOR).map(([id, piece]) =>
    '<li>' + decorArt(id) + '<span><b>' + piece.name + '</b><small>' +
    (piece.reward === 'daily' ? 'Daily Special reward' : piece.reward === 'golden' ? 'Golden Café award' : 'Café level ' + piece.level) +
    '</small></span><b>' + (cafe.decor[id] ? '✓ Owned' : '—') + '</b></li>').join('') + '</ul>';
  return heading('Café Book') + goldenGoals(cafe) + bookRecords(cafe) + tabs +
    (tab === 'dishes' ? dishes() : tab === 'decor' ? decor() : mons());
}

export function missingMon(cafe, id) {
  const mon = SPECIES[id];
  const appeal = appealFor(cafe)[mon.type];
  const stations = Object.keys(STATIONS).filter(station => bestFit(id, station));
  const rooms = [...new Set(stations.map(station => STATIONS[station].room))];
  const haveRoom = rooms.some(room => cafe.rooms[room]);
  const suggestion = Object.entries(DECOR).filter(([, piece]) => piece.appeal[mon.type] && !piece.reward)
    .sort(([, a], [, b]) => a.level - b.level)
    .slice(0, 3).map(([, piece]) => piece.name);
  return {
    title: mon.name,
    body: '<div class="mon-detail silhouette">' + monArt(id) + '<div>' + typeBadge(mon.type) +
      '<p>Favorite · ' + DISHES[mon.favorite].name + '</p><p>Best fit · ' + stations.map(station => STATIONS[station].name).join(', ') + '</p></div></div>' +
      '<p>' + mon.type + ' appeal · ' + appeal + ' / ' + C.visitAt[mon.role] + '</p>' +
      (suggestion.length ? '<p>Try ' + suggestion.join(', ') + '.</p>' : '') +
      (!haveRoom ? '<p>Build ' + rooms.map(room => ROOMS[room].name).join(' or ') + ' to invite this mon.</p>' : '') +
      (DISHES[mon.favorite].night ? '<p>Visits after sunset.</p>' : '') + btn('build', 'See available décor', { className: 'primary' }),
  };
}

export function goldenCard(cafe) {
  return {
    title: 'Golden Café!',
    body: '<div class="golden-award">' + decorArt(GOLDEN_SIGN) +
      '<p>Level 10. Every mon befriended. At least 15 best friends.</p><b>The Golden Sign is in your décor storage.</b></div>' +
      '<div class="golden-team" aria-label="Your café staff">' + Object.keys(cafe.mons).map(mon => monArt(mon)).join('') +
      '</div><div class="credits"><p>Novamon Café</p><small>Featuring the Novamon of NOVA Mobile</small></div>' +
      btn('golden-done', 'Keep the café open', { className: 'primary' }),
  };
}

export function help() {
  return {
    title: 'How to play',
    body: '<ol class="help-list"><li>Tap an order above a station to rush it. Your mons also cook automatically.</li>' +
      '<li>Match a mon’s type to its job in Staff. Tired mons rest and return to work when ready.</li>' +
      '<li>Buy rooms and place decor in Build. Type appeal decides which wild mons visit.</li>' +
      '<li>Greet a wild mon and serve the dish it asks for. It joins the café when the dish is ready.</li>' +
      '<li>Use the Menu to switch off dishes when the pantry runs low. Treats build friendship and unlock signature dishes.</li>' +
      '<li>While you’re away, the café works slowly for up to eight hours. Night service starts at café level 7.</li>' +
      '<li>Open the Café Book to find missing mons and track your Golden Café goals.</li></ol>',
  };
}
