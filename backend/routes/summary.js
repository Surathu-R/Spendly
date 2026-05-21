const router = require('express').Router();
const db   = require('../config/db');
const auth = require('../middleware/auth');

router.use(auth);

// GET /api/summary/monthly?month=5&year=2025
router.get('/monthly', async (req, res, next) => {
  try {
    const month = parseInt(req.query.month) || new Date().getMonth() + 1;
    const year  = parseInt(req.query.year)  || new Date().getFullYear();

    const [[summary]] = await db.query(
      `SELECT * FROM v_monthly_summary WHERE user_id=? AND yr=? AND mo=?`,
      [req.user.id, year, month]
    );

    const [byCategory] = await db.query(
      `SELECT c.name, c.icon, c.color,
              SUM(e.amount) AS total,
              COUNT(*) AS count
       FROM expenses e
       JOIN categories c ON c.id = e.category_id
       WHERE e.user_id=? AND e.type='expense'
         AND YEAR(e.expense_date)=? AND MONTH(e.expense_date)=?
       GROUP BY e.category_id
       ORDER BY total DESC`,
      [req.user.id, year, month]
    );

    const [dailyTrend] = await db.query(
      `SELECT DAY(expense_date) AS day,
              SUM(CASE WHEN type='expense' THEN amount ELSE 0 END) AS expenses,
              SUM(CASE WHEN type='income'  THEN amount ELSE 0 END) AS income
       FROM expenses
       WHERE user_id=? AND YEAR(expense_date)=? AND MONTH(expense_date)=?
       GROUP BY day ORDER BY day`,
      [req.user.id, year, month]
    );

    res.json({ summary: summary || {}, byCategory, dailyTrend });
  } catch (err) { next(err); }
});

// GET /api/summary/yearly?year=2025
router.get('/yearly', async (req, res, next) => {
  try {
    const year = parseInt(req.query.year) || new Date().getFullYear();
    const [rows] = await db.query(
      `SELECT * FROM v_monthly_summary WHERE user_id=? AND yr=? ORDER BY mo`,
      [req.user.id, year]
    );
    res.json(rows);
  } catch (err) { next(err); }
});

module.exports = router;
