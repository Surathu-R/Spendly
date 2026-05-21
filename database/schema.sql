-- ============================================================
--  EXPENSE TRACKER - MySQL Database Schema
--  Version: 1.0.0
-- ============================================================

CREATE DATABASE IF NOT EXISTS expense_tracker
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE expense_tracker;

-- ────────────────────────────────────────────────────────────
-- USERS TABLE
-- ────────────────────────────────────────────────────────────
CREATE TABLE users (
  id            INT UNSIGNED      NOT NULL AUTO_INCREMENT,
  name          VARCHAR(100)      NOT NULL,
  email         VARCHAR(191)      NOT NULL,
  password_hash VARCHAR(255)      NOT NULL,
  avatar_url    VARCHAR(500)          NULL,
  currency      CHAR(3)           NOT NULL DEFAULT 'USD',
  monthly_budget DECIMAL(12,2)        NULL,
  created_at    TIMESTAMP         NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    TIMESTAMP         NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_email (email)
) ENGINE=InnoDB;

-- ────────────────────────────────────────────────────────────
-- CATEGORIES TABLE
-- ────────────────────────────────────────────────────────────
CREATE TABLE categories (
  id         INT UNSIGNED  NOT NULL AUTO_INCREMENT,
  user_id    INT UNSIGNED      NULL COMMENT 'NULL = system-wide default',
  name       VARCHAR(80)   NOT NULL,
  icon       VARCHAR(10)   NOT NULL DEFAULT '💰',
  color      CHAR(7)       NOT NULL DEFAULT '#6366f1',
  created_at TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_categories_user (user_id),
  CONSTRAINT fk_categories_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Default system categories
INSERT INTO categories (user_id, name, icon, color) VALUES
  (NULL, 'Food & Dining',     '🍔', '#f59e0b'),
  (NULL, 'Transportation',    '🚗', '#3b82f6'),
  (NULL, 'Shopping',          '🛍️', '#ec4899'),
  (NULL, 'Entertainment',     '🎬', '#8b5cf6'),
  (NULL, 'Health & Medical',  '🏥', '#ef4444'),
  (NULL, 'Utilities',         '💡', '#14b8a6'),
  (NULL, 'Housing & Rent',    '🏠', '#f97316'),
  (NULL, 'Education',         '📚', '#06b6d4'),
  (NULL, 'Travel',            '✈️', '#a855f7'),
  (NULL, 'Savings',           '💎', '#10b981'),
  (NULL, 'Other',             '📌', '#6b7280');

-- ────────────────────────────────────────────────────────────
-- EXPENSES TABLE
-- ────────────────────────────────────────────────────────────
CREATE TABLE expenses (
  id          INT UNSIGNED       NOT NULL AUTO_INCREMENT,
  user_id     INT UNSIGNED       NOT NULL,
  category_id INT UNSIGNED       NOT NULL,
  title       VARCHAR(200)       NOT NULL,
  amount      DECIMAL(12,2)      NOT NULL,
  type        ENUM('expense','income') NOT NULL DEFAULT 'expense',
  notes       TEXT                   NULL,
  receipt_url VARCHAR(500)           NULL,
  expense_date DATE               NOT NULL,
  created_at  TIMESTAMP          NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  TIMESTAMP          NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_expenses_user       (user_id),
  KEY idx_expenses_category   (category_id),
  KEY idx_expenses_date       (expense_date),
  KEY idx_expenses_user_date  (user_id, expense_date),
  CONSTRAINT fk_expenses_user     FOREIGN KEY (user_id)     REFERENCES users(id)      ON DELETE CASCADE,
  CONSTRAINT fk_expenses_category FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE RESTRICT
) ENGINE=InnoDB;

-- ────────────────────────────────────────────────────────────
-- BUDGETS TABLE  (per-category monthly budget)
-- ────────────────────────────────────────────────────────────
CREATE TABLE budgets (
  id          INT UNSIGNED   NOT NULL AUTO_INCREMENT,
  user_id     INT UNSIGNED   NOT NULL,
  category_id INT UNSIGNED   NOT NULL,
  amount      DECIMAL(12,2)  NOT NULL,
  month       TINYINT        NOT NULL CHECK (month BETWEEN 1 AND 12),
  year        SMALLINT       NOT NULL,
  created_at  TIMESTAMP      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  TIMESTAMP      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_budget_user_cat_period (user_id, category_id, month, year),
  CONSTRAINT fk_budgets_user     FOREIGN KEY (user_id)     REFERENCES users(id)      ON DELETE CASCADE,
  CONSTRAINT fk_budgets_category FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ────────────────────────────────────────────────────────────
-- SESSIONS TABLE  (for JWT refresh-token rotation)
-- ────────────────────────────────────────────────────────────
CREATE TABLE sessions (
  id            INT UNSIGNED  NOT NULL AUTO_INCREMENT,
  user_id       INT UNSIGNED  NOT NULL,
  refresh_token VARCHAR(512)  NOT NULL,
  expires_at    DATETIME      NOT NULL,
  created_at    TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_sessions_user  (user_id),
  KEY idx_sessions_token (refresh_token(64)),
  CONSTRAINT fk_sessions_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ────────────────────────────────────────────────────────────
-- USEFUL VIEWS
-- ────────────────────────────────────────────────────────────

-- Monthly summary per user
CREATE VIEW v_monthly_summary AS
SELECT
  e.user_id,
  YEAR(e.expense_date)  AS yr,
  MONTH(e.expense_date) AS mo,
  SUM(CASE WHEN e.type='expense' THEN e.amount ELSE 0 END) AS total_expenses,
  SUM(CASE WHEN e.type='income'  THEN e.amount ELSE 0 END) AS total_income,
  COUNT(*)                                                  AS transaction_count
FROM expenses e
GROUP BY e.user_id, yr, mo;

-- Category spend vs budget
CREATE VIEW v_category_budget_status AS
SELECT
  b.user_id,
  b.category_id,
  c.name        AS category_name,
  c.icon,
  c.color,
  b.month,
  b.year,
  b.amount      AS budget_amount,
  COALESCE(SUM(e.amount), 0) AS spent_amount,
  (b.amount - COALESCE(SUM(e.amount), 0)) AS remaining
FROM budgets b
JOIN categories c ON c.id = b.category_id
LEFT JOIN expenses e
  ON  e.user_id     = b.user_id
  AND e.category_id = b.category_id
  AND e.type        = 'expense'
  AND MONTH(e.expense_date) = b.month
  AND YEAR(e.expense_date)  = b.year
GROUP BY b.user_id, b.category_id, b.month, b.year;
