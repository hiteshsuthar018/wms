require('dotenv').config();
const pool = require('./pool');

async function migrate() {
  const client = await pool.connect();
  try {
    console.log('🔄 Running migrations...');

    await client.query(`
      CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        email VARCHAR(255) UNIQUE NOT NULL,
        password_hash VARCHAR(255) NOT NULL,
        role VARCHAR(20) NOT NULL DEFAULT 'client',
        created_at TIMESTAMPTZ DEFAULT NOW()
      );
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS websites (
        id SERIAL PRIMARY KEY,
        owner_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
        url VARCHAR(512) NOT NULL,
        name VARCHAR(255),
        is_default BOOLEAN DEFAULT FALSE,
        eth_balance NUMERIC(20, 8) DEFAULT 0,
        reward_per_ping NUMERIC(20, 8) DEFAULT 0.00001,
        status VARCHAR(10) DEFAULT 'unknown',
        uptime_percent NUMERIC(5, 2) DEFAULT 100.00,
        last_checked_at TIMESTAMPTZ,
        created_at TIMESTAMPTZ DEFAULT NOW()
      );
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS pings (
        id SERIAL PRIMARY KEY,
        website_id INTEGER REFERENCES websites(id) ON DELETE CASCADE,
        worker_address VARCHAR(42) NOT NULL,
        status VARCHAR(10) NOT NULL,
        response_time_ms INTEGER,
        status_code INTEGER,
        pinged_at TIMESTAMPTZ DEFAULT NOW()
      );
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS rewards (
        id SERIAL PRIMARY KEY,
        worker_address VARCHAR(42) NOT NULL,
        website_id INTEGER REFERENCES websites(id) ON DELETE SET NULL,
        amount NUMERIC(20, 8) NOT NULL,
        claimed BOOLEAN DEFAULT FALSE,
        ping_id INTEGER REFERENCES pings(id) ON DELETE SET NULL,
        created_at TIMESTAMPTZ DEFAULT NOW()
      );
    `);

    // Index for faster lookups
    await client.query(`CREATE INDEX IF NOT EXISTS idx_pings_website_id ON pings(website_id);`);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_pings_worker ON pings(worker_address);`);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_rewards_worker ON rewards(worker_address);`);

    console.log('✅ Migrations complete!');
  } catch (err) {
    console.error('❌ Migration error:', err.message);
    throw err;
  } finally {
    client.release();
  }
}

migrate()
  .then(() => process.exit(0))
  .catch(() => process.exit(1));
