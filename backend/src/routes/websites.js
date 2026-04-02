const express = require('express');
const pool = require('../db/pool');
const authMiddleware = require('../middleware/auth');

const router = express.Router();

// GET all websites (for workers - public)
router.get('/', async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT w.id, w.url, w.name, w.status, w.uptime_percent, w.reward_per_ping,
             w.eth_balance, w.last_checked_at, w.is_default,
             u.email as owner_email
      FROM websites w
      LEFT JOIN users u ON w.owner_id = u.id
      ORDER BY w.created_at DESC
    `);
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch websites' });
  }
});

// GET websites for logged-in client
router.get('/my', authMiddleware, async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT w.*, 
        COALESCE((SELECT COUNT(*) FROM pings p WHERE p.website_id = w.id), 0) as total_pings,
        COALESCE((SELECT COUNT(*) FROM pings p WHERE p.website_id = w.id AND p.status = 'up'), 0) as up_pings
      FROM websites w
      WHERE w.owner_id = $1
      ORDER BY w.created_at DESC
    `, [req.user.id]);
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch your websites' });
  }
});

// POST add website (client only)
router.post('/', authMiddleware, async (req, res) => {
  if (req.user.role !== 'client') return res.status(403).json({ error: 'Only clients can add websites' });

  const { url, name } = req.body;
  if (!url) return res.status(400).json({ error: 'URL is required' });

  try {
    new URL(url); // validate URL format
  } catch {
    return res.status(400).json({ error: 'Invalid URL format' });
  }

  try {
    const result = await pool.query(
      `INSERT INTO websites (owner_id, url, name, status, eth_balance, reward_per_ping)
       VALUES ($1, $2, $3, 'unknown', 0, 0.00001)
       RETURNING *`,
      [req.user.id, url, name || url]
    );
    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to add website' });
  }
});

// POST deposit ETH balance (simulated - backend tracks it)
router.post('/:id/deposit', authMiddleware, async (req, res) => {
  const { amount } = req.body;
  if (!amount || isNaN(amount) || amount <= 0) return res.status(400).json({ error: 'Invalid amount' });

  try {
    const site = await pool.query('SELECT * FROM websites WHERE id=$1 AND owner_id=$2', [req.params.id, req.user.id]);
    if (site.rows.length === 0) return res.status(404).json({ error: 'Website not found' });

    const result = await pool.query(
      'UPDATE websites SET eth_balance = eth_balance + $1 WHERE id=$2 RETURNING *',
      [amount, req.params.id]
    );
    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Deposit failed' });
  }
});

// GET ping logs for a website
router.get('/:id/logs', authMiddleware, async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT p.*, w.url
      FROM pings p
      JOIN websites w ON p.website_id = w.id
      WHERE p.website_id = $1
      ORDER BY p.pinged_at DESC
      LIMIT 50
    `, [req.params.id]);
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch logs' });
  }
});

module.exports = router;
