const fs = require('fs');
const path = require('path');

const DATA_FILE = path.join(__dirname, 'data', 'characters.json');

function ensureFile() {
  const dir = path.dirname(DATA_FILE);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  if (!fs.existsSync(DATA_FILE)) fs.writeFileSync(DATA_FILE, JSON.stringify({}, null, 2));
}

function loadAll() {
  ensureFile();
  const raw = fs.readFileSync(DATA_FILE, 'utf8');
  try {
    return JSON.parse(raw || '{}');
  } catch (e) {
    return {};
  }
}

function saveAll(data) {
  ensureFile();
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
}

function getCharacter(userId) {
  const all = loadAll();
  return all[userId] || null;
}

function setCharacter(userId, character) {
  const all = loadAll();
  all[userId] = character;
  saveAll(all);
}

function deleteCharacter(userId) {
  const all = loadAll();
  delete all[userId];
  saveAll(all);
}

module.exports = { getCharacter, setCharacter, deleteCharacter, loadAll };
