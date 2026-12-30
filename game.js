const $ = id => document.getElementById(id);

let peer = null;
let isHost = false;
let myPlayerId = null;
let myName = '';
let roomId = null;
let connections = new Set();
let hostConn = null;
let state = null;
let playerCounter = 0;

function show(id) {
  $(id).classList.remove('hidden');
}

function hide(id) {
  $(id).classList.add('hidden');
}

function setStatus(text) {
  $('lobbyStatus').textContent = text;
  if (!$('room').classList.contains('hidden')) $('roomInfo').textContent = text;
  if (!$('game').classList.contains('hidden')) $('gameStatus').textContent = text;
}

function cleanName(name) {
  return String(name || 'Hráč').replace(/[<>]/g, '').trim().slice(0, 20) || 'Hráč';
}

function randomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 5; i++) code += chars[Math.floor(Math.random() * chars.length)];
  return code;
}

function addLog(text) {
  state.log.push(text);
  if (state.log.length > 100) state.log.shift();
}

function addPlayer(name, isHostPlayer) {
  const id = isHostPlayer ? 'host' : `p${++playerCounter}`;
  state.players[id] = { name, hp: 100, maxHp: 100, attack: 10, gold: 0 };
  addLog(`${name} se připojil.`);
  return id;
}

function removePlayer(id) {
  if (state.players[id]) {
    delete state.players[id];
    addLog('Hráč se odpojil.');
  }
}

function createMonsters() {
  return [
    { id: 'm1', name: 'Goblin', hp: 40, maxHp: 40, attack: 5 },
    { id: 'm2', name: 'Vlk', hp: 60, maxHp: 60, attack: 8 },
    { id: 'm3', name: 'Drak', hp: 100, maxHp: 100, attack: 12 }
  ];
}

function checkEnd() {
  if (state.status !== 'playing') return;
  if (state.monsters.every(m => m.hp <= 0)) {
    state.status = 'won';
    addLog('Všichni protivníci jsou poraženi! Vyhráli jste!');
  } else if (Object.values(state.players).every(p => p.hp <= 0)) {
    state.status = 'lost';
    addLog('Všichni hráči jsou mimo hru. Prohra!');
  }
}

function applyAction(playerId, data) {
  const player = state.players[playerId];
  if (!player || player.hp <= 0) return;

  if (data.action === 'attack') {
    const monster = state.monsters.find(m => m.id === data.monsterId && m.hp > 0);
    if (!monster) return;
    const damage = player.attack + Math.floor(Math.random() * 5) - 2;
    monster.hp = Math.max(0, monster.hp - damage);
    addLog(`${player.name} zaútočil na ${monster.name} a způsobil ${damage} škody.`);
    if (monster.hp === 0) {
      player.gold += 20;
      addLog(`${monster.name} je poražen! ${player.name} získal 20 zlata.`);
    } else {
      const counter = monster.attack;
      player.hp = Math.max(0, player.hp - counter);
      addLog(`${monster.name} se brání a způsobuje ${counter} škody.`);
      if (player.hp === 0) addLog(`${player.name} je mimo hru!`);
    }
  } else if (data.action === 'heal') {
    if (player.hp >= player.maxHp) return;
    player.hp = Math.min(player.maxHp, player.hp + 20);
    addLog(`${player.name} se vyléčil o 20 HP.`);
  }
  checkEnd();
}

function broadcastState() {
  if (!isHost) return;
  const msg = { type: 'state', state };
  connections.forEach(conn => {
    if (conn.open) conn.send(msg);
  });
}

function handleHostMessage(conn, data) {
  if (!data || !data.type) return;
  if (data.type === 'join') {
    const id = addPlayer(cleanName(data.name), false);
    conn.playerId = id;
    conn.send({ type: 'welcome', playerId: id, state });
    broadcastState();
    renderAll();
  } else if (data.type === 'action') {
    if (state.status !== 'playing') return;
    applyAction(conn.playerId, data);
    broadcastState();
    renderAll();
  }
}

function handleClientMessage(data) {
  if (data.type === 'welcome') {
    myPlayerId = data.playerId;
    state = data.state;
    hide('lobby');
    renderAll();
  } else if (data.type === 'state') {
    state = data.state;
    renderAll();
  } else if (data.type === 'error') {
    setStatus(data.message);
  }
}

function initHost() {
  state = { status: 'lobby', players: {}, monsters: [], log: [] };
  peer = new Peer(`pulse-rpg-${roomId}`);
  peer.on('open', () => {
    myPlayerId = addPlayer(myName, true);
    $('roomCodeLabel').textContent = roomId;
    hide('lobby');
    show('room');
    renderAll();
  });
  peer.on('connection', conn => {
    connections.add(conn);
    conn.on('data', data => handleHostMessage(conn, data));
    conn.on('close', () => {
      connections.delete(conn);
      if (conn.playerId) {
        removePlayer(conn.playerId);
        broadcastState();
        renderAll();
      }
    });
  });
  peer.on('error', err => setStatus(`Chyba: ${err.type}`));
  peer.on('close', () => setStatus('Hostitel ukončil hru.'));
}

function initClient() {
  peer = new Peer();
  peer.on('open', () => {
    hostConn = peer.connect(`pulse-rpg-${roomId}`, { reliable: true });
    hostConn.on('open', () => hostConn.send({ type: 'join', name: myName }));
    hostConn.on('data', handleClientMessage);
    hostConn.on('close', () => setStatus('Spojení s hostitelem bylo ukončeno.'));
  });
  peer.on('error', err => setStatus(`Chyba: ${err.type}`));
}

function sendAction(action, monsterId) {
  if (!state || state.status !== 'playing') return;
  const payload = { type: 'action', action, monsterId };
  if (isHost) {
    applyAction(myPlayerId, payload);
    broadcastState();
    renderAll();
  } else if (hostConn && hostConn.open) {
    hostConn.send(payload);
  }
}

function hpBar(hp, maxHp) {
  const bar = document.createElement('div');
  bar.className = 'bar';
  const fill = document.createElement('div');
  fill.style.width = `${Math.max(0, (hp / maxHp) * 100)}%`;
  bar.appendChild(fill);
  return bar;
}

function renderRoom() {
  if (!state) return;
  if (isHost) {
    $('roomInfo').textContent = `Hráčů: ${Object.keys(state.players).length}. Pošli ostatním odkaz.`;
    $('startBtn').classList.toggle('hidden', state.status !== 'lobby');
  } else {
    $('roomInfo').textContent = `Připojeno jako ${myName}. Čekám na spuštění hry.`;
    $('startBtn').classList.add('hidden');
  }
}

function renderGame() {
  if (!state) return;
  const myPlayer = state.players[myPlayerId];
  const canAct = state.status === 'playing' && myPlayer && myPlayer.hp > 0;

  $('players').replaceChildren();
  Object.values(state.players).forEach(p => {
    const div = document.createElement('div');
    div.className = 'player';
    const title = document.createElement('h3');
    title.textContent = `${p.name}${p.hp <= 0 ? ' (mimo hru)' : ''}`;
    div.appendChild(title);
    div.appendChild(hpBar(p.hp, p.maxHp));
    const info = document.createElement('p');
    info.className = 'small';
    info.textContent = `HP ${p.hp}/${p.maxHp} • Útok ${p.attack} • Zlato ${p.gold}`;
    div.appendChild(info);
    $('players').appendChild(div);
  });

  $('monsters').replaceChildren();
  state.monsters.forEach(m => {
    const div = document.createElement('div');
    div.className = 'monster';
    const title = document.createElement('h3');
    title.textContent = `${m.name}${m.hp <= 0 ? ' (poražen)' : ''}`;
    div.appendChild(title);
    div.appendChild(hpBar(m.hp, m.maxHp));
    const info = document.createElement('p');
    info.className = 'small';
    info.textContent = `HP ${m.hp}/${m.maxHp} • Útok ${m.attack}`;
    div.appendChild(info);
    if (canAct && m.hp > 0) {
      const btn = document.createElement('button');
      btn.textContent = 'Útočit';
      btn.onclick = () => sendAction('attack', m.id);
      div.appendChild(btn);
    }
    $('monsters').appendChild(div);
  });

  $('actions').replaceChildren();
  const healBtn = document.createElement('button');
  healBtn.textContent = 'Vyléčit se (+20 HP)';
  healBtn.disabled = !canAct || !myPlayer || myPlayer.hp >= myPlayer.maxHp;
  healBtn.onclick = () => sendAction('heal');
  $('actions').appendChild(healBtn);

  if (state.status === 'lobby') $('gameStatus').textContent = 'Čeká se na spuštění hry.';
  else if (state.status === 'playing') $('gameStatus').textContent = 'Hra běží.';
  else if (state.status === 'won') $('gameStatus').textContent = 'Vyhráli jste!';
  else if (state.status === 'lost') $('gameStatus').textContent = 'Prohra!';
}

function renderLog() {
  if (!state) return;
  $('log').replaceChildren();
  state.log.slice(-30).reverse().forEach(text => {
    const li = document.createElement('li');
    li.textContent = text;
    $('log').appendChild(li);
  });
}

function updateScreens() {
  if (!state) return;
  hide('lobby');
  if (state.status === 'lobby') {
    show('room');
    hide('game');
  } else {
    hide('room');
    show('game');
  }
}

function renderAll() {
  renderRoom();
  renderGame();
  renderLog();
  updateScreens();
}

$('createBtn').addEventListener('click', () => {
  if (typeof Peer === 'undefined') {
    setStatus('PeerJS se nenačetl. Zkontroluj internet.');
    return;
  }
  myName = cleanName($('hostName').value);
  roomId = randomCode();
  isHost = true;
  initHost();
});

$('joinBtn').addEventListener('click', () => {
  if (typeof Peer === 'undefined') {
    setStatus('PeerJS se nenačetl. Zkontroluj internet.');
    return;
  }
  myName = cleanName($('joinName').value);
  roomId = $('roomCode').value.trim().toUpperCase();
  if (!roomId) {
    setStatus('Zadej kód místnosti.');
    return;
  }
  isHost = false;
  initClient();
});

$('startBtn').addEventListener('click', () => {
  if (!isHost || !state || state.status !== 'lobby') return;
  state.status = 'playing';
  state.monsters = createMonsters();
  addLog('Hra začala!');
  broadcastState();
  renderAll();
});

$('copyLinkBtn').addEventListener('click', () => {
  const link = `${location.origin}${location.pathname}#room=${roomId}`;
  if (navigator.clipboard) {
    navigator.clipboard.writeText(link).then(() => setStatus('Odkaz zkopírován.')).catch(() => setStatus('Kopírování se nepodařilo.'));
  } else {
    setStatus(link);
  }
});

const hashMatch = location.hash.match(/#room=([A-Za-z0-9]+)/);
if (hashMatch) $('roomCode').value = hashMatch[1].toUpperCase();
