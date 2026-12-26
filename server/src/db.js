const { DatabaseSync } = require('node:sqlite');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const bcrypt = require('bcryptjs');

function createDatabase(dbPath) {
  const resolvedPath =
    dbPath || path.join(__dirname, '..', 'data', 'krikbuzz.db');

  if (resolvedPath !== ':memory:') {
    fs.mkdirSync(path.dirname(resolvedPath), { recursive: true });
  }

  const db = new DatabaseSync(resolvedPath);

  if (resolvedPath !== ':memory:') {
    db.exec('PRAGMA journal_mode = WAL;');
  }
  db.exec('PRAGMA foreign_keys = ON;');

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'fan',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS matches (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      series TEXT NOT NULL,
      format TEXT NOT NULL,
      venue TEXT NOT NULL,
      status TEXT NOT NULL,
      overs_limit INTEGER NOT NULL DEFAULT 20,
      team_a_name TEXT NOT NULL,
      team_a_short TEXT NOT NULL,
      team_a_color TEXT NOT NULL,
      team_b_name TEXT NOT NULL,
      team_b_short TEXT NOT NULL,
      team_b_color TEXT NOT NULL,
      team_a_players TEXT NOT NULL,
      team_b_players TEXT NOT NULL,
      current_innings INTEGER NOT NULL DEFAULT 1,
      target INTEGER,
      toss_info TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS balls (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      match_id TEXT NOT NULL,
      seq INTEGER NOT NULL,
      innings INTEGER NOT NULL,
      over_num INTEGER NOT NULL,
      ball_in_over INTEGER NOT NULL,
      display_over TEXT NOT NULL,
      batsman TEXT NOT NULL,
      non_striker TEXT NOT NULL,
      bowler TEXT NOT NULL,
      runs_batsman INTEGER NOT NULL DEFAULT 0,
      runs_extras INTEGER NOT NULL DEFAULT 0,
      total_runs INTEGER NOT NULL DEFAULT 0,
      extra_type TEXT,
      is_legal INTEGER NOT NULL DEFAULT 1,
      is_wicket INTEGER NOT NULL DEFAULT 0,
      wicket_type TEXT,
      dismissed_batsman TEXT,
      commentary TEXT NOT NULL,
      created_at TEXT NOT NULL,
      UNIQUE(match_id, seq),
      FOREIGN KEY (match_id) REFERENCES matches(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_balls_match_seq ON balls(match_id, seq);

    CREATE TABLE IF NOT EXISTS predictions (
      id TEXT PRIMARY KEY,
      match_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      innings INTEGER NOT NULL,
      over_num INTEGER NOT NULL,
      bucket TEXT NOT NULL,
      points INTEGER,
      status TEXT NOT NULL DEFAULT 'pending',
      created_at TEXT NOT NULL,
      UNIQUE(match_id, user_id, innings, over_num),
      FOREIGN KEY (match_id) REFERENCES matches(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS chat_messages (
      id TEXT PRIMARY KEY,
      match_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      user_name TEXT NOT NULL,
      user_role TEXT NOT NULL,
      text TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (match_id) REFERENCES matches(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_chat_match_created ON chat_messages(match_id, created_at);

    CREATE TABLE IF NOT EXISTS innings_summaries (
      id TEXT PRIMARY KEY,
      match_id TEXT NOT NULL,
      innings INTEGER NOT NULL,
      summary TEXT NOT NULL,
      highlights TEXT NOT NULL,
      created_at TEXT NOT NULL,
      UNIQUE(match_id, innings),
      FOREIGN KEY (match_id) REFERENCES matches(id) ON DELETE CASCADE
    );
  `);

  addProfileColumns(db);
  seedInitialData(db);
  return db;
}

// Databases created before profiles existed only have the basic user columns.
function addProfileColumns(db) {
  const existing = db
    .prepare('PRAGMA table_info(users)')
    .all()
    .map((c) => c.name);
  for (const column of ['phone_number', 'gender', 'date_of_birth']) {
    if (!existing.includes(column)) {
      db.exec(`ALTER TABLE users ADD COLUMN ${column} TEXT`);
    }
  }
  db.exec(
    'CREATE UNIQUE INDEX IF NOT EXISTS idx_users_phone ON users(phone_number)'
  );
}

function seedInitialData(db) {
  const now = new Date().toISOString();

  // Seed default admin & demo fan if no users exist
  const userCount = db.prepare('SELECT COUNT(*) as c FROM users').get().c;
  if (userCount === 0) {
    const insertUser = db.prepare(
      'INSERT INTO users (id, email, name, password_hash, role, created_at) VALUES (?, ?, ?, ?, ?, ?)'
    );
    insertUser.run(
      'user-admin-1',
      'admin@krikbuzz.live',
      'Match Referee (Admin)',
      bcrypt.hashSync('admin123', 10),
      'admin',
      now
    );
    insertUser.run(
      'user-fan-1',
      'fan@krikbuzz.live',
      'Aarav Sharma',
      bcrypt.hashSync('fan123', 10),
      'fan',
      now
    );
    insertUser.run(
      'user-fan-2',
      'priya@krikbuzz.live',
      'Priya Verma',
      bcrypt.hashSync('fan123', 10),
      'fan',
      now
    );
  }

  // Seed matches if empty
  const matchCount = db.prepare('SELECT COUNT(*) as c FROM matches').get().c;
  if (matchCount === 0) {
    const insertMatch = db.prepare(`
      INSERT INTO matches (
        id, title, series, format, venue, status, overs_limit,
        team_a_name, team_a_short, team_a_color,
        team_b_name, team_b_short, team_b_color,
        team_a_players, team_b_players,
        current_innings, target, toss_info, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const indPlayers = [
      'Rohit Sharma',
      'Yashasvi Jaiswal',
      'Virat Kohli',
      'Suryakumar Yadav',
      'Rishabh Pant',
      'Hardik Pandya',
      'Ravindra Jadeja',
      'Axar Patel',
      'Kuldeep Yadav',
      'Jasprit Bumrah',
      'Arshdeep Singh',
    ];
    const ausPlayers = [
      'Travis Head',
      'Mitchell Marsh',
      'Glenn Maxwell',
      'Marcus Stoinis',
      'Tim David',
      'Matthew Wade',
      'Pat Cummins',
      'Mitchell Starc',
      'Adam Zampa',
      'Josh Hazlewood',
      'Spencer Johnson',
    ];

    const engPlayers = [
      'Phil Salt',
      'Jos Buttler',
      'Will Jacks',
      'Harry Brook',
      'Liam Livingstone',
      'Sam Curran',
      'Moeen Ali',
      'Jofra Archer',
      'Adil Rashid',
      'Mark Wood',
      'Reece Topley',
    ];

    const saPlayers = [
      'Quinton de Kock',
      'Reeza Hendricks',
      'Aiden Markram',
      'Heinrich Klaasen',
      'David Miller',
      'Tristan Stubbs',
      'Marco Jansen',
      'Keshav Maharaj',
      'Kagiso Rabada',
      'Anrich Nortje',
      'Tabraiz Shamsi',
    ];

    // 1. Always-live demo match
    insertMatch.run(
      'demo',
      'India vs Australia, 3rd T20I',
      'Border-Gavaskar T20I Series 2026',
      'T20I',
      'Narendra Modi Stadium, Ahmedabad',
      'live',
      20,
      'India',
      'IND',
      '#3b82f6',
      'Australia',
      'AUS',
      '#f59e0b',
      JSON.stringify(indPlayers),
      JSON.stringify(ausPlayers),
      1,
      null,
      'India won the toss and elected to bat first',
      now
    );

    // 2. Second live/upcoming match for rich dashboard
    insertMatch.run(
      'ind-eng-2t20',
      'India vs England, 2nd T20I',
      'England Tour of India 2026',
      'T20I',
      'Wankhede Stadium, Mumbai',
      'upcoming',
      20,
      'India',
      'IND',
      '#3b82f6',
      'England',
      'ENG',
      '#ef4444',
      JSON.stringify(indPlayers),
      JSON.stringify(engPlayers),
      1,
      null,
      'Toss at 7:00 PM IST',
      now
    );

    // 3. Completed match for Results / Scorecard reference
    insertMatch.run(
      'aus-sa-1t20',
      'Australia vs South Africa, 1st T20I',
      'Tri-Nation T20I Cup 2026',
      'T20I',
      'Melbourne Cricket Ground, Melbourne',
      'completed',
      20,
      'Australia',
      'AUS',
      '#f59e0b',
      'South Africa',
      'SA',
      '#10b981',
      JSON.stringify(ausPlayers),
      JSON.stringify(saPlayers),
      2,
      175,
      'Australia won by 4 wickets',
      now
    );
  }
}

function generateId(prefix = 'id') {
  return `${prefix}-${crypto.randomUUID()}`;
}

module.exports = {
  createDatabase,
  generateId,
};
