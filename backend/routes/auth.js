const router    = require('express').Router();
const bcrypt    = require('bcryptjs');
const jwt       = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');
const { body, validationResult } = require('express-validator');
const db        = require('../config/db');
const auth      = require('../middleware/auth');

const signAccess  = (id, email) =>
  jwt.sign({ id, email }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || '15m' });

const signRefresh = (id) =>
  jwt.sign({ id }, process.env.JWT_REFRESH_SECRET, { expiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d' });

// ── POST /api/auth/register ───────────────────────────────────
router.post('/register',
  body('name').trim().notEmpty().isLength({ max: 100 }),
  body('email').isEmail().normalizeEmail(),
  body('password').isLength({ min: 6 }),
  async (req, res, next) => {
    const errs = validationResult(req);
    if (!errs.isEmpty()) return res.status(422).json({ errors: errs.array() });
    try {
      const { name, email, password } = req.body;
      const [existing] = await db.query('SELECT id FROM users WHERE email=?', [email]);
      if (existing.length) return res.status(409).json({ error: 'Email already registered' });

      const hash = await bcrypt.hash(password, 12);
      const [result] = await db.query(
        'INSERT INTO users (name, email, password_hash) VALUES (?,?,?)',
        [name, email, hash]
      );
      const userId = result.insertId;
      const accessToken  = signAccess(userId, email);
      const refreshToken = signRefresh(userId);
      const expiresAt    = new Date(Date.now() + 7 * 24 * 3600 * 1000);
      await db.query('INSERT INTO sessions (user_id, refresh_token, expires_at) VALUES (?,?,?)',
        [userId, refreshToken, expiresAt]);

      res.status(201).json({ accessToken, refreshToken, user: { id: userId, name, email } });
    } catch (err) { next(err); }
  }
);

// ── POST /api/auth/login ──────────────────────────────────────
router.post('/login',
  body('email').isEmail().normalizeEmail(),
  body('password').notEmpty(),
  async (req, res, next) => {
    const errs = validationResult(req);
    if (!errs.isEmpty()) return res.status(422).json({ errors: errs.array() });
    try {
      const { email, password } = req.body;
      const [rows] = await db.query('SELECT * FROM users WHERE email=?', [email]);
      if (!rows.length) return res.status(401).json({ error: 'Invalid credentials' });

      const user  = rows[0];
      const valid = await bcrypt.compare(password, user.password_hash);
      if (!valid) return res.status(401).json({ error: 'Invalid credentials' });

      const accessToken  = signAccess(user.id, user.email);
      const refreshToken = signRefresh(user.id);
      const expiresAt    = new Date(Date.now() + 7 * 24 * 3600 * 1000);
      await db.query('INSERT INTO sessions (user_id, refresh_token, expires_at) VALUES (?,?,?)',
        [user.id, refreshToken, expiresAt]);

      res.json({
        accessToken, refreshToken,
        user: { id: user.id, name: user.name, email: user.email, currency: user.currency }
      });
    } catch (err) { next(err); }
  }
);

// ── POST /api/auth/refresh ────────────────────────────────────
router.post('/refresh', async (req, res, next) => {
  const { refreshToken } = req.body;
  if (!refreshToken) return res.status(400).json({ error: 'Refresh token required' });
  try {
    const decoded = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET);
    const [rows]  = await db.query(
      'SELECT * FROM sessions WHERE user_id=? AND refresh_token=? AND expires_at > NOW()',
      [decoded.id, refreshToken]
    );
    if (!rows.length) return res.status(401).json({ error: 'Session expired' });

    const [users] = await db.query('SELECT id, email FROM users WHERE id=?', [decoded.id]);
    const user    = users[0];
    const newAccessToken  = signAccess(user.id, user.email);
    const newRefreshToken = signRefresh(user.id);
    const expiresAt       = new Date(Date.now() + 7 * 24 * 3600 * 1000);

    await db.query('UPDATE sessions SET refresh_token=?, expires_at=? WHERE id=?',
      [newRefreshToken, expiresAt, rows[0].id]);

    res.json({ accessToken: newAccessToken, refreshToken: newRefreshToken });
  } catch (err) { next(err); }
});

// ── POST /api/auth/logout ─────────────────────────────────────
router.post('/logout', auth, async (req, res, next) => {
  const { refreshToken } = req.body;
  try {
    if (refreshToken) await db.query('DELETE FROM sessions WHERE user_id=? AND refresh_token=?', [req.user.id, refreshToken]);
    else await db.query('DELETE FROM sessions WHERE user_id=?', [req.user.id]);
    res.json({ message: 'Logged out' });
  } catch (err) { next(err); }
});

// ── GET /api/auth/me ──────────────────────────────────────────
router.get('/me', auth, async (req, res, next) => {
  try {
    const [rows] = await db.query(
      'SELECT id, name, email, currency, monthly_budget, created_at FROM users WHERE id=?',
      [req.user.id]
    );
    if (!rows.length) return res.status(404).json({ error: 'User not found' });
    res.json(rows[0]);
  } catch (err) { next(err); }
});

module.exports = router;
