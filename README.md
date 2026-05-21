# ✦ Spendly — 3-Tier Expense Tracker

A production-ready expense tracking application with a stylish dark UI.

## Stack
| Tier       | Technology               |
|------------|--------------------------|
| Frontend   | Vanilla HTML/CSS/JS      |
| Web Server | Nginx (reverse proxy)    |
| Backend    | Node.js + Express        |
| Database   | MySQL 8                  |
| Auth       | JWT + Refresh tokens     |
| Process    | PM2 (cluster mode)       |

## Project Structure
```
expense-tracker/
├── database/
│   └── schema.sql          # MySQL tables, views, seed data
├── backend/
│   ├── server.js           # Express entry point
│   ├── config/db.js        # MySQL connection pool
│   ├── middleware/auth.js  # JWT authentication
│   ├── routes/
│   │   ├── auth.js         # register / login / refresh / logout
│   │   ├── expenses.js     # CRUD transactions
│   │   ├── categories.js   # categories
│   │   ├── budgets.js      # monthly budgets
│   │   └── summary.js      # analytics & summaries
│   ├── ecosystem.config.js # PM2 production config
│   ├── Dockerfile
│   └── package.json
├── frontend/
│   └── index.html          # Single-page app (dark UI)
├── nginx/
│   └── spendly.conf        # Nginx virtual host config
└── docs/
    └── HOSTING_GUIDE.md    # Step-by-step deployment guide
```

## Quick Start (local dev)
```bash
# 1. Start MySQL and import schema
mysql -u root -p < database/schema.sql

# 2. Setup backend
cd backend
cp .env.example .env   # fill in your values
npm install
npm run dev            # starts on :5000

# 3. Open frontend
# Open frontend/index.html in browser (or serve with any static server)
# Make sure BASE_URL in index.html = 'http://localhost:5000/api'
```

## API Endpoints
| Method | Endpoint                    | Description              |
|--------|-----------------------------|--------------------------|
| POST   | /api/auth/register          | Create account           |
| POST   | /api/auth/login             | Get tokens               |
| POST   | /api/auth/refresh           | Rotate refresh token     |
| POST   | /api/auth/logout            | Invalidate session       |
| GET    | /api/auth/me                | Current user profile     |
| GET    | /api/expenses               | List (paginated, filtered)|
| POST   | /api/expenses               | Create transaction       |
| PUT    | /api/expenses/:id           | Update transaction       |
| DELETE | /api/expenses/:id           | Delete transaction       |
| GET    | /api/categories             | List categories          |
| POST   | /api/categories             | Create custom category   |
| GET    | /api/budgets                | Monthly budget status    |
| POST   | /api/budgets                | Set/update budget        |
| GET    | /api/summary/monthly        | Monthly analytics        |
| GET    | /api/summary/yearly         | Yearly overview          |

## Deployment
See [docs/HOSTING_GUIDE.md](docs/HOSTING_GUIDE.md) for the full step-by-step guide.
