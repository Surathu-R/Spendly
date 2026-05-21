// routes/categories.js
const router = require('express').Router();
const { body, validationResult } = require('express-validator');
const db   = require('../config/db');
const auth = require('../middleware/auth');

router.use(auth);

router.get('/', async (req, res, next) => {
  try {
    const [rows] = await db.query(
      'SELECT * FROM categories WHERE user_id IS NULL OR user_id = ? ORDER BY name',
      [req.user.id]
    );
    res.json(rows);
  } catch (err) { next(err); }
});

router.post('/',
  body('name').trim().notEmpty().isLength({ max: 80 }),
  body('icon').optional().trim(),
  body('color').optional().matches(/^#[0-9A-Fa-f]{6}$/),
  async (req, res, next) => {
    const errs = validationResult(req);
    if (!errs.isEmpty()) return res.status(422).json({ errors: errs.array() });
    try {
      const { name, icon = '📌', color = '#6366f1' } = req.body;
      const [result] = await db.query(
        'INSERT INTO categories (user_id, name, icon, color) VALUES (?,?,?,?)',
        [req.user.id, name, icon, color]
      );
      res.status(201).json({ id: result.insertId, user_id: req.user.id, name, icon, color });
    } catch (err) { next(err); }
  }
);

module.exports = router;
