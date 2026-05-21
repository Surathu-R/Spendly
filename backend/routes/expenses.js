const router = require('express').Router();
const { body, query, param, validationResult } = require('express-validator');
const db   = require('../config/db');
const auth = require('../middleware/auth');

router.use(auth);

// ── GET /api/expenses ─────────────────────────────────────────
router.get('/',
  query('page').optional().isInt({ min: 1 }),
  query('limit').optional().isInt({ min: 1, max: 100 }),
  query('type').optional().isIn(['expense', 'income']),
  query('category_id').optional().isInt(),
  query('from').optional().isDate(),
  query('to').optional().isDate(),
  async (req, res, next) => {
    const errs = validationResult(req);
    if (!errs.isEmpty()) return res.status(422).json({ errors: errs.array() });
    try {
      const page     = parseInt(req.query.page)  || 1;
      const limit    = parseInt(req.query.limit) || 20;
      const offset   = (page - 1) * limit;
      const params   = [req.user.id];
      let   where    = 'WHERE e.user_id = ?';

      if (req.query.type)        { where += ' AND e.type = ?';                params.push(req.query.type); }
      if (req.query.category_id) { where += ' AND e.category_id = ?';         params.push(req.query.category_id); }
      if (req.query.from)        { where += ' AND e.expense_date >= ?';        params.push(req.query.from); }
      if (req.query.to)          { where += ' AND e.expense_date <= ?';        params.push(req.query.to); }

      const [[{ total }]] = await db.query(
        `SELECT COUNT(*) AS total FROM expenses e ${where}`, params
      );
      const [rows] = await db.query(
        `SELECT e.*, c.name AS category_name, c.icon AS category_icon, c.color AS category_color
         FROM expenses e
         JOIN categories c ON c.id = e.category_id
         ${where}
         ORDER BY e.expense_date DESC, e.created_at DESC
         LIMIT ? OFFSET ?`,
        [...params, limit, offset]
      );
      res.json({ data: rows, meta: { total, page, limit, pages: Math.ceil(total / limit) } });
    } catch (err) { next(err); }
  }
);

// ── POST /api/expenses ────────────────────────────────────────
router.post('/',
  body('title').trim().notEmpty().isLength({ max: 200 }),
  body('amount').isFloat({ min: 0.01 }),
  body('category_id').isInt({ min: 1 }),
  body('expense_date').isDate(),
  body('type').optional().isIn(['expense', 'income']),
  body('notes').optional().trim().isLength({ max: 1000 }),
  async (req, res, next) => {
    const errs = validationResult(req);
    if (!errs.isEmpty()) return res.status(422).json({ errors: errs.array() });
    try {
      const { title, amount, category_id, expense_date, type = 'expense', notes } = req.body;
      const [result] = await db.query(
        'INSERT INTO expenses (user_id, category_id, title, amount, type, notes, expense_date) VALUES (?,?,?,?,?,?,?)',
        [req.user.id, category_id, title, amount, type, notes || null, expense_date]
      );
      const [rows] = await db.query(
        `SELECT e.*, c.name AS category_name, c.icon AS category_icon, c.color AS category_color
         FROM expenses e JOIN categories c ON c.id = e.category_id WHERE e.id = ?`,
        [result.insertId]
      );
      res.status(201).json(rows[0]);
    } catch (err) { next(err); }
  }
);

// ── PUT /api/expenses/:id ─────────────────────────────────────
router.put('/:id',
  param('id').isInt(),
  body('title').optional().trim().notEmpty().isLength({ max: 200 }),
  body('amount').optional().isFloat({ min: 0.01 }),
  body('category_id').optional().isInt({ min: 1 }),
  body('expense_date').optional().isDate(),
  body('type').optional().isIn(['expense', 'income']),
  body('notes').optional().trim(),
  async (req, res, next) => {
    const errs = validationResult(req);
    if (!errs.isEmpty()) return res.status(422).json({ errors: errs.array() });
    try {
      const fields = ['title', 'amount', 'category_id', 'expense_date', 'type', 'notes']
        .filter(f => req.body[f] !== undefined);
      if (!fields.length) return res.status(400).json({ error: 'Nothing to update' });

      const set    = fields.map(f => `${f} = ?`).join(', ');
      const values = fields.map(f => req.body[f]);
      const [result] = await db.query(
        `UPDATE expenses SET ${set} WHERE id = ? AND user_id = ?`,
        [...values, req.params.id, req.user.id]
      );
      if (!result.affectedRows) return res.status(404).json({ error: 'Expense not found' });

      const [rows] = await db.query(
        `SELECT e.*, c.name AS category_name, c.icon AS category_icon, c.color AS category_color
         FROM expenses e JOIN categories c ON c.id = e.category_id WHERE e.id = ?`,
        [req.params.id]
      );
      res.json(rows[0]);
    } catch (err) { next(err); }
  }
);

// ── DELETE /api/expenses/:id ──────────────────────────────────
router.delete('/:id', param('id').isInt(), async (req, res, next) => {
  try {
    const [result] = await db.query('DELETE FROM expenses WHERE id=? AND user_id=?',
      [req.params.id, req.user.id]);
    if (!result.affectedRows) return res.status(404).json({ error: 'Expense not found' });
    res.json({ message: 'Deleted' });
  } catch (err) { next(err); }
});

module.exports = router;
