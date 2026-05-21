const router = require('express').Router();
const { body, query, validationResult } = require('express-validator');
const db   = require('../config/db');
const auth = require('../middleware/auth');

router.use(auth);

// GET /api/budgets?month=5&year=2025
router.get('/',
  query('month').optional().isInt({ min: 1, max: 12 }),
  query('year').optional().isInt({ min: 2000, max: 2100 }),
  async (req, res, next) => {
    try {
      const month = parseInt(req.query.month) || new Date().getMonth() + 1;
      const year  = parseInt(req.query.year)  || new Date().getFullYear();
      const [rows] = await db.query(
        `SELECT v.* FROM v_category_budget_status v WHERE v.user_id=? AND v.month=? AND v.year=?`,
        [req.user.id, month, year]
      );
      res.json(rows);
    } catch (err) { next(err); }
  }
);

// POST /api/budgets  (upsert)
router.post('/',
  body('category_id').isInt({ min: 1 }),
  body('amount').isFloat({ min: 0 }),
  body('month').isInt({ min: 1, max: 12 }),
  body('year').isInt({ min: 2000, max: 2100 }),
  async (req, res, next) => {
    const errs = validationResult(req);
    if (!errs.isEmpty()) return res.status(422).json({ errors: errs.array() });
    try {
      const { category_id, amount, month, year } = req.body;
      await db.query(
        `INSERT INTO budgets (user_id, category_id, amount, month, year)
         VALUES (?,?,?,?,?)
         ON DUPLICATE KEY UPDATE amount = VALUES(amount)`,
        [req.user.id, category_id, amount, month, year]
      );
      res.status(201).json({ message: 'Budget saved' });
    } catch (err) { next(err); }
  }
);

module.exports = router;
