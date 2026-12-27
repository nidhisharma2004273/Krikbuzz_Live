const mongoose = require('mongoose');
const crypto = require('node:crypto');
const dns = require('node:dns');
const bcrypt = require('bcryptjs');

const DEFAULT_MONGO_URI = 'mongodb://127.0.0.1:27017/krikbuzz_live';

function buildSchemas() {
  const userSchema = new mongoose.Schema(
    {
      id: { type: String, required: true, unique: true, index: true },
      email: { type: String, required: true, unique: true, lowercase: true, trim: true },
      name: { type: String, required: true },
      password_hash: { type: String, required: true },
      role: { type: String, required: true, enum: ['fan', 'admin'], default: 'fan' },
      phone_number: { type: String, default: null },
      gender: { type: String, default: null },
      date_of_birth: { type: String, default: null },
      avatar_url: { type: String, default: null },
      created_at: { type: String, required: true },
    },
    { versionKey: false }
  );
  userSchema.index(
    { phone_number: 1 },
    {
      unique: true,
      partialFilterExpression: { phone_number: { $type: 'string' } },
    }
  );

  const matchSchema = new mongoose.Schema(
    {
      id: { type: String, required: true, unique: true, index: true },
      title: { type: String, required: true },
      series: { type: String, required: true },
      format: { type: String, required: true },
      venue: { type: String, required: true },
      status: { type: String, required: true, enum: ['upcoming', 'live', 'completed'] },
      overs_limit: { type: Number, required: true, min: 1, default: 20 },
      team_a_name: { type: String, required: true },
      team_a_short: { type: String, required: true },
      team_a_color: { type: String, required: true },
      team_b_name: { type: String, required: true },
      team_b_short: { type: String, required: true },
      team_b_color: { type: String, required: true },
      team_a_players: { type: String, required: true },
      team_b_players: { type: String, required: true },
      current_innings: { type: Number, required: true, enum: [1, 2], default: 1 },
      target: { type: Number, default: null },
      toss_info: { type: String, default: null },
      created_at: { type: String, required: true },
    },
    { versionKey: false }
  );

  const ballSchema = new mongoose.Schema(
    {
      match_id: { type: String, required: true },
      seq: { type: Number, required: true, min: 1 },
      innings: { type: Number, required: true, enum: [1, 2] },
      over_num: { type: Number, required: true, min: 1 },
      ball_in_over: { type: Number, required: true },
      display_over: { type: String, required: true },
      batsman: { type: String, required: true },
      non_striker: { type: String, required: true },
      bowler: { type: String, required: true },
      runs_batsman: { type: Number, required: true, default: 0 },
      runs_extras: { type: Number, required: true, default: 0 },
      total_runs: { type: Number, required: true, default: 0 },
      extra_type: { type: String, default: null },
      is_legal: { type: Number, required: true, default: 1 },
      is_wicket: { type: Number, required: true, default: 0 },
      wicket_type: { type: String, default: null },
      dismissed_batsman: { type: String, default: null },
      commentary: { type: String, required: true },
      created_at: { type: String, required: true },
    },
    { versionKey: false }
  );
  ballSchema.index({ match_id: 1, seq: 1 }, { unique: true });
  ballSchema.index({ match_id: 1, innings: 1, over_num: 1 });

  const predictionSchema = new mongoose.Schema(
    {
      id: { type: String, required: true, unique: true, index: true },
      match_id: { type: String, required: true },
      user_id: { type: String, required: true },
      innings: { type: Number, required: true, enum: [1, 2] },
      over_num: { type: Number, required: true, min: 1 },
      bucket: { type: String, required: true, enum: ['0-5', '6-10', '11+'] },
      points: { type: Number, default: null },
      status: { type: String, required: true, enum: ['pending', 'scored'], default: 'pending' },
      created_at: { type: String, required: true },
    },
    { versionKey: false }
  );
  predictionSchema.index(
    { match_id: 1, user_id: 1, innings: 1, over_num: 1 },
    { unique: true }
  );

  const chatMessageSchema = new mongoose.Schema(
    {
      id: { type: String, required: true, unique: true, index: true },
      match_id: { type: String, required: true },
      user_id: { type: String, required: true },
      user_name: { type: String, required: true },
      user_role: { type: String, required: true, enum: ['fan', 'admin'] },
      text: { type: String, required: true },
      created_at: { type: String, required: true },
    },
    { versionKey: false }
  );
  chatMessageSchema.index({ match_id: 1, created_at: 1 });

  const inningsSummarySchema = new mongoose.Schema(
    {
      id: { type: String, required: true, unique: true, index: true },
      match_id: { type: String, required: true },
      innings: { type: Number, required: true, enum: [1, 2] },
      summary: { type: String, required: true },
      highlights: { type: String, required: true },
      created_at: { type: String, required: true },
    },
    { versionKey: false }
  );
  inningsSummarySchema.index({ match_id: 1, innings: 1 }, { unique: true });

  const providerCacheSchema = new mongoose.Schema(
    {
      key: { type: String, required: true, unique: true, index: true },
      payload: { type: mongoose.Schema.Types.Mixed, required: true },
      updated_at: { type: String, required: true },
    },
    { versionKey: false }
  );

  return {
    userSchema,
    matchSchema,
    ballSchema,
    predictionSchema,
    chatMessageSchema,
    inningsSummarySchema,
    providerCacheSchema,
  };
}

async function seedInitialData(models) {
  const { User, Match } = models;
  const now = new Date().toISOString();

  const seedUsers = [
    {
      id: 'user-admin-1',
      email: 'admin@krikbuzz.live',
      name: 'Match Referee (Admin)',
      password_hash: bcrypt.hashSync('admin123', 10),
      role: 'admin',
      created_at: now,
    },
    {
      id: 'user-fan-1',
      email: 'fan@krikbuzz.live',
      name: 'Aarav Sharma',
      password_hash: bcrypt.hashSync('fan123', 10),
      role: 'fan',
      created_at: now,
    },
    {
      id: 'user-fan-2',
      email: 'priya@krikbuzz.live',
      name: 'Priya Verma',
      password_hash: bcrypt.hashSync('fan123', 10),
      role: 'fan',
      created_at: now,
    },
  ];

  await User.bulkWrite(
    seedUsers.map((u) => ({
      updateOne: {
        filter: { email: u.email },
        update: { $setOnInsert: u },
        upsert: true,
      },
    }))
  );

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

  const seedMatches = [
    {
      id: 'demo',
      title: 'India vs Australia, 3rd T20I',
      series: 'Border-Gavaskar T20I Series 2026',
      format: 'T20I',
      venue: 'Narendra Modi Stadium, Ahmedabad',
      status: 'live',
      overs_limit: 20,
      team_a_name: 'India',
      team_a_short: 'IND',
      team_a_color: '#3b82f6',
      team_b_name: 'Australia',
      team_b_short: 'AUS',
      team_b_color: '#f59e0b',
      team_a_players: JSON.stringify(indPlayers),
      team_b_players: JSON.stringify(ausPlayers),
      current_innings: 1,
      target: null,
      toss_info: 'India won the toss and elected to bat first',
      created_at: now,
    },
    {
      id: 'ind-eng-2t20',
      title: 'India vs England, 2nd T20I',
      series: 'England Tour of India 2026',
      format: 'T20I',
      venue: 'Wankhede Stadium, Mumbai',
      status: 'upcoming',
      overs_limit: 20,
      team_a_name: 'India',
      team_a_short: 'IND',
      team_a_color: '#3b82f6',
      team_b_name: 'England',
      team_b_short: 'ENG',
      team_b_color: '#ef4444',
      team_a_players: JSON.stringify(indPlayers),
      team_b_players: JSON.stringify(engPlayers),
      current_innings: 1,
      target: null,
      toss_info: 'Toss at 7:00 PM IST',
      created_at: now,
    },
    {
      id: 'aus-sa-1t20',
      title: 'Australia vs South Africa, 1st T20I',
      series: 'Tri-Nation T20I Cup 2026',
      format: 'T20I',
      venue: 'Melbourne Cricket Ground, Melbourne',
      status: 'completed',
      overs_limit: 20,
      team_a_name: 'Australia',
      team_a_short: 'AUS',
      team_a_color: '#f59e0b',
      team_b_name: 'South Africa',
      team_b_short: 'SA',
      team_b_color: '#10b981',
      team_a_players: JSON.stringify(ausPlayers),
      team_b_players: JSON.stringify(saPlayers),
      current_innings: 2,
      target: 175,
      toss_info: 'Australia won by 4 wickets',
      created_at: now,
    },
  ];

  await Match.bulkWrite(
    seedMatches.map((m) => ({
      updateOne: {
        filter: { id: m.id },
        update: { $setOnInsert: m },
        upsert: true,
      },
    }))
  );
}

async function createDatabase(mongoUri) {
  const uri = mongoUri || process.env.MONGODB_URI || DEFAULT_MONGO_URI;
  if (!mongoUri && !process.env.MONGODB_URI && process.env.NODE_ENV === 'production') {
    throw new Error('MONGODB_URI environment variable is required in production');
  }
  if (uri.startsWith('mongodb+srv://')) {
    // Fallback to public DNS resolvers for SRV lookups on networks/Windows where local DNS refuses SRV queries.
    dns.setServers(['8.8.8.8', '1.1.1.1']);
  }
  const conn = mongoose.createConnection(uri, {
    serverSelectionTimeoutMS: 10000,
  });

  conn.on('error', (err) => {
    console.error('MongoDB connection error:', err.message);
  });
  conn.on('disconnected', () => {
    console.warn('MongoDB connection disconnected');
  });

  await conn.asPromise();

  const schemas = buildSchemas();
  const models = {
    User: conn.model('User', schemas.userSchema),
    Match: conn.model('Match', schemas.matchSchema),
    Ball: conn.model('Ball', schemas.ballSchema),
    Prediction: conn.model('Prediction', schemas.predictionSchema),
    ChatMessage: conn.model('ChatMessage', schemas.chatMessageSchema),
    InningsSummary: conn.model('InningsSummary', schemas.inningsSummarySchema),
    ProviderCache: conn.model('ProviderCache', schemas.providerCacheSchema),
  };

  await Promise.all(Object.values(models).map((m) => m.init()));
  await seedInitialData(models);

  return {
    conn,
    models,
    close: () => conn.close(),
  };
}

function generateId(prefix = 'id') {
  return `${prefix}-${crypto.randomUUID()}`;
}

module.exports = {
  createDatabase,
  generateId,
};
