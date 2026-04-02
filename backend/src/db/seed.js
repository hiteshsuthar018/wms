require('dotenv').config();
const pool = require('./pool');

const DEFAULT_WEBSITES = [
  { url: 'https://google.com', name: 'Google', reward_per_ping: 0.00001, eth_balance: 0.01 },
  { url: 'https://github.com', name: 'GitHub', reward_per_ping: 0.00001, eth_balance: 0.01 },
  { url: 'https://vercel.com', name: 'Vercel', reward_per_ping: 0.00001, eth_balance: 0.01 },
  { url: 'https://cloudflare.com', name: 'Cloudflare', reward_per_ping: 0.00001, eth_balance: 0.005 },
  { url: 'https://anthropic.com', name: 'Anthropic', reward_per_ping: 0.00002, eth_balance: 0.005 },
];

async function seed() {
  const client = await pool.connect();
  try {
    console.log('🌱 Seeding default websites...');

    for (const site of DEFAULT_WEBSITES) {
      await client.query(
        `INSERT INTO websites (url, name, is_default, eth_balance, reward_per_ping, status)
         VALUES ($1, $2, TRUE, $3, $4, 'unknown')
         ON CONFLICT DO NOTHING`,
        [site.url, site.name, site.eth_balance, site.reward_per_ping]
      );
      console.log(`  ✅ Added: ${site.url}`);
    }

    console.log('✅ Seeding complete!');
  } catch (err) {
    console.error('❌ Seed error:', err.message);
    throw err;
  } finally {
    client.release();
  }
}

seed()
  .then(() => process.exit(0))
  .catch(() => process.exit(1));
