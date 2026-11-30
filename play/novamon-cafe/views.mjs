import { CONFIG as C, STARTERS, SPECIES, STATIONS, ROOMS, DISHES, DECOR, TOWNSFOLK, TYPE_COLORS, VISITORS } from '../../carts/novamon-cafe/assets/data.mjs';
import { bestFit, staffPosition, appealFor, decorAvailable, upgradeCost } from '../../carts/novamon-cafe/code.js';

export const assets = '../../carts/novamon-cafe/assets/';
export const esc = value => String(value).replace(/[&<>"']/g, char =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const money = value => value.toLocaleString('en-US') + ' coins';
const data = (key, value) => ' data-' + key + '="' + esc(value) + '"';
const heading = (name, subtitle = '') => '<header class="page-heading"><h1>' + name + '</h1>' +
  (subtitle ? '<p>' + subtitle + '</p>' : '') + '</header>';
const art = (dir, id, className) => '<img class="' + className + '" src="' + assets + dir + '/' + id + '.webp" alt="" draggable="false">';
export const monArt = id => art('mons', id, 'mon-art');
const foodArt = id => art('food', id, 'food-art');

export function btn(action, text, { attrs = '', className = '', disabled = false } = {}) {
  return '<button type="button" data-action="' + action + '" class="' + className + '"' + attrs +
    (disabled ? ' disabled' : '') + '>' + text + '</button>';
}

const typeBadge = type => '<span class="type" style="--type:' + TYPE_COLORS[type] + '">' + type + '</span>';
const price = coins => '<span class="price">' + money(coins) + '</span>';
const decorArt = id => /^[a-z-]+$/.test(DECOR[id].art) ? foodArt(DECOR[id].art) : '<span class="emoji-art" aria-hidden="true">' + DECOR[id].art + '</span>';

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
    'rooms/' + id + '.webp)"><h2 class="wood-sign">' + ROOMS[id].name + '</h2>' +
    '<div class="scenery-decor">' + cafe.rooms[id].decor.map((piece, i) => piece ?
      '<span class="scene-decor decor-' + ROOMS[id].slots[i] + ' slot-' + i + '">' + decorArt(piece) + '</span>' : '').join('') +
    '</div><div data-live="customers-' + id + '"></div><div data-live="stations-' + id + '"></div>' +
    (id === 'ground' ? '<div class="bench" data-live="rest"></div><div class="visitors" data-live="visitors"></div>' : '') +
    '</section>').join('');
  return '<h1 class="sr-only">Your café</h1><div class="cafe-scene">' + stages + '</div>' +
    '<div class="opening" data-live="opening"></div><section class="service" aria-label="Café activity" data-live="service"></section>';
}

export function liveStations(cafe, room) {
  return ROOMS[room].stations.map(id => {
    const station = cafe.stations[id];
    const info = STATIONS[id];
    const queue = cafe.orders.filter(order => DISHES[order.dish].station === id);
    const cook = queue.find(order => order.worker) ?? queue[0];
    const group = station.slots.filter(member => member && !cafe.mons[member].resting);
    const kitchen = id === 'garden' ? 'Grows berries and herbs' : id === 'delivery' ? 'Takes orders to go' : '';
    const current = cook ? DISHES[cook.dish] : null;
    const missing = current?.ingredient && !cook.prepared && !cook.visitor && !cafe.pantry[current.ingredient] && !cafe.batches[cook.dish];
    const bubble = cook ? btn('rush', foodArt(cook.dish) + (missing ? '<span>Needs ' + current.ingredient + '</span>' :
      cook.worker ? '<progress aria-label="Cooking progress" max="' + current.time + '" data-order="' + cook.id +
      '"></progress>' : '<span>Queued</span>'), { className: 'order-bubble', attrs: data('id', cook.id) +
        ' aria-label="' + (cook.rushed ? 'Rushed ' : 'Rush ') + esc(current.name) + '"' }) : '';
    return '<div class="scene-station station-' + id + '"><div class="working-mons">' +
      group.map(mon => btn('mon', monArt(mon), { className: 'scene-mon', attrs: data('mon', mon) +
        ' aria-label="' + esc(cafe.mons[mon].nickname) + '"' })).join('') + '</div>' +
      (bubble || (!group.length ? btn('station-staff', 'Assign', { className: 'order-bubble empty', attrs: data('station', id) }) : '')) +
      '<span class="station-sign" title="' + kitchen + '">' + info.name + '</span></div>';
  }).join('');
}

export function liveCustomers(cafe, room) {
  const rooms = Object.keys(cafe.rooms);
  const offset = rooms.slice(0, rooms.indexOf(room)).reduce((total, id) => total + ROOMS[id].tables, 0);
  const guests = cafe.customers.filter(customer => !customer.toGo).slice(offset, offset + ROOMS[room].tables);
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
    '</b><span>Last ' + C.smilesMax + ' customers</span></div><div><b>' + Object.keys(cafe.mons).length + ' / ' + VISITORS.length +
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
  return {
    title: esc(mon.nickname),
    body: '<div class="mon-detail">' + monArt(id) + '<div>' + typeBadge(species.type) +
      '<p><b>' + species.style + '</b> · ' + (job ? STATIONS[job.station].name : 'Meadow') + '</p><p>Favorite · ' + DISHES[species.favorite].name +
      '</p><label>Energy <progress value="' + mon.energy + '" max="100"></progress></label></div></div>' +
      '<div class="split">' + btn('staff-mon', 'Assign', { className: 'primary', attrs: data('mon', id) }) +
      btn('rest', mon.resting ? 'Resting' : 'Rest', { className: 'secondary', attrs: data('mon', id), disabled: mon.resting || mon.energy >= C.restedAt }) + '</div>' +
      btn('rename', 'Rename', { className: 'secondary', attrs: data('mon', id) }),
  };
}

export function visitorCard(cafe, visitor) {
  const mon = SPECIES[visitor.mon];
  const dish = DISHES[visitor.dish];
  const team = cafe.stations[dish.station]?.slots.some(Boolean);
  return {
    title: mon.name + ' came to visit',
    body: '<div class="mon-detail">' + monArt(visitor.mon) + '<div>' + typeBadge(mon.type) + '<p>' + mon.style +
      '</p><p>' + mon.name + ' would love ' + dish.name + '.</p></div></div>' +
      '<div class="dish-choice">' + foodArt(visitor.dish) + '<strong>' + dish.name + '</strong></div>' +
      (visitor.requested ? '<p>The order is in the ' + STATIONS[dish.station].name + ' queue.</p>'
        : btn('befriend', 'Make it', { className: 'primary', attrs: data('id', visitor.id), disabled: !team })) +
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
      '<p>' + room.stations.map(station => STATIONS[station].name).join(', ') + ' · ' + room.tables + ' tables</p>' +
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
  const pieces = Object.entries(DECOR).filter(([, piece]) => piece.slot === kind && piece.level <= cafe.level);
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
    '</div><ul class="menu-list">' + Object.entries(DISHES).map(([id, dish]) => {
      const station = STATIONS[dish.station];
      const hasStation = Boolean(cafe.stations[dish.station]);
      const levelLocked = cafe.level < dish.level;
      const enabled = !levelLocked && hasStation;
      const requirements = [];
      if (levelLocked) requirements.push('Unlocks at level ' + dish.level);
      if (!hasStation) requirements.push('Requires ' + ROOMS[station.room].name);
      if (enabled && dish.ingredient) requirements.push('Needs ' + dish.ingredient);
      return '<li>' + foodArt(id) + '<div class="menu-item"><strong>' + dish.name + '</strong><small>' +
        station.name + ' · ' + money(dish.price) + '</small>' +
        requirements.map(requirement => '<small class="menu-hint">' + requirement + '</small>').join('') +
        '</div><label class="toggle"><input type="checkbox" data-dish="' + id + '" aria-label="' +
        dish.name + ' on the menu"' + (cafe.menu[id] ? ' checked' : '') + (enabled ? '' : ' disabled') + '><i></i></label></li>';
    }).join('') + '</ul>';
}

export function help() {
  return {
    title: 'How to play',
    body: '<ol class="help-list"><li>Tap an order above a station to rush it. Your mons also cook automatically.</li>' +
      '<li>Match a mon’s type to its job in Staff. Tired mons rest and return to work when ready.</li>' +
      '<li>Buy rooms and place decor in Build. Type appeal decides which wild mons visit.</li>' +
      '<li>Greet a wild mon and serve the dish it asks for. It joins the café when the dish is ready.</li>' +
      '<li>Use the Menu to switch off dishes when the pantry runs low.</li></ol>',
  };
}
