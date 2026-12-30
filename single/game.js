const $ = id => document.getElementById(id);

const SPECIES = {
  emberfox: { name: 'Emberfox', type: 'Oheň', hp: 60, attack: 12, defense: 5, speed: 10, color: '#f97316' },
  aquaturtle: { name: 'AquaTurtle', type: 'Voda', hp: 75, attack: 9, defense: 8, speed: 6, color: '#3b82f6' },
  leafling: { name: 'Leafling', type: 'Tráva', hp: 65, attack: 10, defense: 7, speed: 8, color: '#22c55e' },
  sparkbat: { name: 'SparkBat', type: 'Elektřina', hp: 55, attack: 14, defense: 4, speed: 14, color: '#eab308' },
  rockgolem: { name: 'RockGolem', type: 'Hornina', hp: 90, attack: 11, defense: 12, speed: 4, color: '#78716c' },
  shadowcat: { name: 'ShadowCat', type: 'Stín', hp: 60, attack: 13, defense: 5, speed: 12, color: '#8b5cf6' }
};

const STARTERS = ['emberfox', 'aquaturtle', 'leafling'];
const SAVE_KEY = 'puls-rpg-save';

let game = null;
let battle = null;
let pendingName = 'Hráč';

function cleanName(name) {
  return String(name || 'Hráč').replace(/[<>]/g, '').trim().slice(0, 20) || 'Hráč';
}

function createCreature(speciesKey, level = 1) {
  const s = SPECIES[speciesKey];
  const maxHp = s.hp + (level - 1) * 5;
  return {
    species: speciesKey,
    level,
    xp: 0,
    hp: maxHp,
    maxHp,
    attack: s.attack + (level - 1) * 2,
    defense: s.defense + (level - 1),
    speed: s.speed + (level - 1)
  };
}

function calculateDamage(attacker, defender) {
  return Math.max(1, Math.floor(attacker.attack * (0.8 + Math.random() * 0.4) - defender.defense * 0.5));
}

function catchChance(wild) {
  return Math.min(0.9, 0.15 + (1 - wild.hp / wild.maxHp) * 0.75);
}

function addBattleLog(text) {
  battle.log.push(text);
}

function gainXP(creature, amount) {
  creature.xp += amount;
  while (creature.xp >= creature.level * 20) {
    creature.xp -= creature.level * 20;
    creature.level += 1;
    creature.maxHp += 5;
    creature.hp = Math.min(creature.maxHp, creature.hp + 10);
    creature.attack += 2;
    creature.defense += 1;
    creature.speed += 1;
    addBattleLog(`${SPECIES[creature.species].name} dosáhl úrovně ${creature.level}!`);
  }
}

function saveGame() {
  if (game) localStorage.setItem(SAVE_KEY, JSON.stringify(game));
}

function loadGame() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return false;
    game = JSON.parse(raw);
    showAdventure();
    return true;
  } catch (e) {
    return false;
  }
}

function showScreen(id) {
  ['startScreen', 'starterScreen', 'adventureScreen', 'battleScreen', 'gameOverScreen'].forEach(screenId => {
    $(screenId).classList.toggle('hidden', screenId !== id);
  });
}

function renderStarterList() {
  $('starterList').replaceChildren();
  STARTERS.forEach(key => {
    const s = SPECIES[key];
    const card = document.createElement('div');
    card.className = 'creature-card';
    card.style.borderColor = s.color;
    const title = document.createElement('h3');
    title.textContent = s.name;
    card.appendChild(title);
    const info = document.createElement('p');
    info.className = 'small';
    info.textContent = `${s.type} • HP ${s.hp} • ATK ${s.attack} • DEF ${s.defense} • SPD ${s.speed}`;
    card.appendChild(info);
    const btn = document.createElement('button');
    btn.textContent = 'Vybrat';
    btn.onclick = () => chooseStarter(key);
    card.appendChild(btn);
    $('starterList').appendChild(card);
  });
}

function chooseStarter(key) {
  game = {
    playerName: pendingName,
    party: [createCreature(key)],
    inventory: { potions: 5, balls: 10 },
    defeated: 0
  };
  saveGame();
  showAdventure();
}

function creatureCard(creature, isWild = false) {
  const s = SPECIES[creature.species];
  const div = document.createElement('div');
  div.className = `creature-card${isWild ? ' wild' : ''}`;
  div.style.borderColor = s.color;
  const title = document.createElement('h3');
  title.textContent = `${s.name} (Lv. ${creature.level})`;
  div.appendChild(title);
  const type = document.createElement('p');
  type.className = 'small';
  type.textContent = s.type;
  div.appendChild(type);
  const bar = document.createElement('div');
  bar.className = 'bar';
  const fill = document.createElement('div');
  fill.style.width = `${Math.max(0, (creature.hp / creature.maxHp) * 100)}%`;
  bar.appendChild(fill);
  div.appendChild(bar);
  const info = document.createElement('p');
  info.className = 'small';
  info.textContent = `HP ${creature.hp}/${creature.maxHp} • ATK ${creature.attack} • DEF ${creature.defense} • SPD ${creature.speed}`;
  div.appendChild(info);
  return div;
}

function renderAdventure() {
  if (!game) return;
  $('playerName').textContent = game.playerName;
  $('stats').textContent = `Porazeno divokých stvoření: ${game.defeated} • Lektvary: ${game.inventory.potions} • Koule: ${game.inventory.balls}`;
  $('party').replaceChildren();
  game.party.forEach(creature => {
    $('party').appendChild(creatureCard(creature));
  });
}

function showAdventure() {
  showScreen('adventureScreen');
  renderAdventure();
  saveGame();
}

function startBattle() {
  const keys = Object.keys(SPECIES);
  const speciesKey = keys[Math.floor(Math.random() * keys.length)];
  const level = 1 + Math.floor(Math.random() * 3);
  const activeIndex = game.party.findIndex(c => c.hp > 0);
  if (activeIndex === -1) return;
  battle = {
    wild: createCreature(speciesKey, level),
    activeIndex,
    log: [],
    over: false,
    result: ''
  };
  addBattleLog(`Divoké ${SPECIES[speciesKey].name} (Lv. ${level}) se objevilo!`);
  showScreen('battleScreen');
  renderBattle();
}

function renderBattle() {
  if (!battle) return;
  $('wildCreature').replaceChildren(creatureCard(battle.wild, true));
  $('activeCreature').replaceChildren(creatureCard(game.party[battle.activeIndex]));

  $('battleActions').replaceChildren();
  if (battle.over) {
    const result = document.createElement('p');
    result.textContent = battle.result;
    $('battleActions').appendChild(result);
    const backBtn = document.createElement('button');
    backBtn.textContent = battle.result === 'Prohra' ? 'Konec hry' : 'Zpět do dobrodružství';
    backBtn.onclick = endBattle;
    $('battleActions').appendChild(backBtn);
  } else {
    const active = game.party[battle.activeIndex];
    const attackBtn = document.createElement('button');
    attackBtn.textContent = 'Útočit';
    attackBtn.disabled = active.hp <= 0;
    attackBtn.onclick = playerAttack;
    $('battleActions').appendChild(attackBtn);

    const catchBtn = document.createElement('button');
    catchBtn.textContent = `Chytit (${game.inventory.balls})`;
    catchBtn.disabled = active.hp <= 0 || game.inventory.balls <= 0 || game.party.length >= 6;
    catchBtn.onclick = playerCatch;
    $('battleActions').appendChild(catchBtn);

    const potionBtn = document.createElement('button');
    potionBtn.textContent = `Lektvar (${game.inventory.potions})`;
    potionBtn.disabled = active.hp <= 0 || game.inventory.potions <= 0 || active.hp >= active.maxHp;
    potionBtn.onclick = playerPotion;
    $('battleActions').appendChild(potionBtn);

    const runBtn = document.createElement('button');
    runBtn.textContent = 'Utéct';
    runBtn.disabled = active.hp <= 0;
    runBtn.onclick = playerRun;
    $('battleActions').appendChild(runBtn);
  }

  $('battleLog').replaceChildren();
  battle.log.slice(-20).reverse().forEach(text => {
    const li = document.createElement('li');
    li.textContent = text;
    $('battleLog').appendChild(li);
  });
}

function switchToNextHealthy() {
  const nextIndex = game.party.findIndex(c => c.hp > 0);
  if (nextIndex === -1) return false;
  battle.activeIndex = nextIndex;
  addBattleLog(`Nasazuji ${SPECIES[game.party[nextIndex].species].name}.`);
  return true;
}

function enemyTurn() {
  if (battle.over) return;
  const wild = battle.wild;
  const active = game.party[battle.activeIndex];
  if (!active || active.hp <= 0) return;
  const damage = calculateDamage(wild, active);
  active.hp = Math.max(0, active.hp - damage);
  addBattleLog(`${SPECIES[wild.species].name} zaútočil na ${SPECIES[active.species].name} a způsobil ${damage} škody.`);
  if (active.hp === 0) {
    addBattleLog(`${SPECIES[active.species].name} je mimo hru!`);
    if (!switchToNextHealthy()) {
      battle.over = true;
      battle.result = 'Prohra';
    }
  }
  renderBattle();
}

function playerAttack() {
  if (battle.over) return;
  const active = game.party[battle.activeIndex];
  const wild = battle.wild;
  if (active.hp <= 0 || wild.hp <= 0) return;
  const damage = calculateDamage(active, wild);
  wild.hp = Math.max(0, wild.hp - damage);
  addBattleLog(`${SPECIES[active.species].name} zaútočil na ${SPECIES[wild.species].name} a způsobil ${damage} škody.`);
  if (wild.hp === 0) {
    game.defeated += 1;
    const xp = 20 + wild.level * 10;
    addBattleLog(`${SPECIES[wild.species].name} je poražen! Získal jsi ${xp} XP.`);
    gainXP(active, xp);
    battle.over = true;
    battle.result = 'Vítězství!';
    saveGame();
  } else {
    enemyTurn();
    return;
  }
  renderBattle();
}

function playerCatch() {
  if (battle.over) return;
  if (game.party.length >= 6) {
    addBattleLog('Tvoje tým je plný, nemůžeš chytit.');
    renderBattle();
    return;
  }
  if (game.inventory.balls <= 0) {
    addBattleLog('Nemáš žádné koule!');
    renderBattle();
    return;
  }
  game.inventory.balls -= 1;
  const wild = battle.wild;
  if (Math.random() < catchChance(wild)) {
    game.party.push(wild);
    addBattleLog(`${SPECIES[wild.species].name} byl chycen! Přidal se do týmu.`);
    battle.over = true;
    battle.result = 'Chycení úspěšné!';
    saveGame();
  } else {
    addBattleLog(`${SPECIES[wild.species].name} unikl!`);
    enemyTurn();
    return;
  }
  renderBattle();
}

function playerPotion() {
  if (battle.over) return;
  const active = game.party[battle.activeIndex];
  if (game.inventory.potions <= 0 || active.hp <= 0 || active.hp >= active.maxHp) return;
  game.inventory.potions -= 1;
  active.hp = Math.min(active.maxHp, active.hp + 30);
  addBattleLog(`${SPECIES[active.species].name} se vyléčil o 30 HP.`);
  enemyTurn();
}

function playerRun() {
  if (battle.over) return;
  if (Math.random() < 0.8) {
    addBattleLog('Úspěšně jsi utekl.');
    battle.over = true;
    battle.result = 'Utek';
    saveGame();
    renderBattle();
  } else {
    addBattleLog('Nepodařilo se ti utéct!');
    enemyTurn();
  }
}

function endBattle() {
  if (battle.result === 'Prohra') {
    showScreen('gameOverScreen');
  } else {
    showAdventure();
  }
}

$('newGameBtn').addEventListener('click', () => {
  pendingName = cleanName($('playerNameInput').value);
  showScreen('starterScreen');
  renderStarterList();
});

$('continueBtn').addEventListener('click', () => loadGame());

$('exploreBtn').addEventListener('click', startBattle);

$('restBtn').addEventListener('click', () => {
  game.party.forEach(c => { c.hp = c.maxHp; });
  $('adventureStatus').textContent = 'Odpočinuto! Všechna stvoření mají plné HP.';
  renderAdventure();
  saveGame();
});

$('saveBtn').addEventListener('click', () => {
  saveGame();
  $('adventureStatus').textContent = 'Hra uložena.';
});

$('restartBtn').addEventListener('click', () => {
  localStorage.removeItem(SAVE_KEY);
  location.reload();
});

if (localStorage.getItem(SAVE_KEY)) $('continueBtn').classList.remove('hidden');
