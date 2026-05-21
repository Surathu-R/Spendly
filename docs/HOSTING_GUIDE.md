# 🚀 Spendly – Complete Hosting Guide
## 3-Tier Expense Tracker on Ubuntu VPS (AWS EC2 / DigitalOcean / Hetzner)

---

## Architecture Overview

```
Internet
   │
   ▼
[Nginx :443]  ← SSL termination + static files
   │
   ├── /         → serves /var/www/spendly/index.html  (Frontend)
   │
   └── /api/*    → proxy → Node.js :5000               (Backend)
                              │
                              ▼
                         MySQL :3306                    (Database)
```

---

## PHASE 1 — Server Setup

### Step 1 · Provision a VPS
Recommended: Ubuntu 22.04 LTS, 2 vCPU, 2 GB RAM minimum.
- AWS EC2 t3.small, DigitalOcean Basic Droplet, or Hetzner CX21 all work.
- Open ports: 22 (SSH), 80 (HTTP), 443 (HTTPS) in your firewall/security group.

### Step 2 · Initial server hardening
```bash
# SSH into your server
ssh root@YOUR_SERVER_IP

# Update system
apt update && apt upgrade -y

# Create a non-root user
adduser spendly
usermod -aG sudo spendly

# Copy SSH keys to new user
rsync --archive --chown=spendly:spendly ~/.ssh /home/spendly

# Switch to new user for all remaining steps
su - spendly
```

---

## PHASE 2 — Install Dependencies

### Step 3 · Install Node.js 20 LTS
```bash
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt-get install -y nodejs
node -v   # should print v20.x.x
```

### Step 4 · Install MySQL 8
```bash
sudo apt install -y mysql-server
sudo systemctl start mysql
sudo systemctl enable mysql

# Secure installation
sudo mysql_secure_installation
# Answer: Y, set root password, Y to all remaining prompts
```

### Step 5 · Install Nginx
```bash
sudo apt install -y nginx
sudo systemctl enable nginx
sudo systemctl start nginx
```

### Step 6 · Install PM2 (process manager)
```bash
sudo npm install -g pm2
```

---

## PHASE 3 — Database Setup

### Step 7 · Create database and user
```bash
sudo mysql -u root -p
```

Inside MySQL shell:
```sql
CREATE DATABASE expense_tracker CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE USER 'expense_user'@'localhost' IDENTIFIED BY 'StrongPassw0rd!';
GRANT ALL PRIVILEGES ON expense_tracker.* TO 'expense_user'@'localhost';
FLUSH PRIVILEGES;
EXIT;
```

### Step 8 · Import schema
```bash
# Upload schema.sql to server first, then:
mysql -u expense_user -p expense_tracker < /home/spendly/schema.sql
# Enter StrongPassw0rd! when prompted
```

Verify:
```bash
mysql -u expense_user -p expense_tracker -e "SHOW TABLES;"
# Should list: users, categories, expenses, budgets, sessions
```

---

## PHASE 4 — Deploy Backend

### Step 9 · Upload backend files
```bash
# On your LOCAL machine:
scp -r ./expense-tracker/backend spendly@YOUR_SERVER_IP:/home/spendly/spendly-api
```

Or use git:
```bash
# On server:
git clone https://github.com/youruser/expense-tracker.git /home/spendly/spendly-api
```

### Step 10 · Configure environment
```bash
cd /home/spendly/spendly-api
cp .env.example .env
nano .env
```

Fill in your values:
```env
PORT=5000
NODE_ENV=production
DB_HOST=localhost
DB_PORT=3306
DB_USER=expense_user
DB_PASSWORD=StrongPassw0rd!
DB_NAME=expense_tracker
JWT_SECRET=<run: openssl rand -base64 64>
JWT_REFRESH_SECRET=<run: openssl rand -base64 64>
FRONTEND_URL=https://yourdomain.com
```

Generate secrets:
```bash
openssl rand -base64 64   # copy output → JWT_SECRET
openssl rand -base64 64   # copy output → JWT_REFRESH_SECRET
```

### Step 11 · Install dependencies and test
```bash
cd /home/spendly/spendly-api
npm install --production

# Test manually first
node server.js
# Should print: ✅ MySQL connected  🚀 API running on port 5000
# Press Ctrl+C to stop
```

### Step 12 · Copy to production directory
```bash
sudo mkdir -p /var/www/spendly-api
sudo cp -r /home/spendly/spendly-api/* /var/www/spendly-api/
sudo chown -R spendly:spendly /var/www/spendly-api
```

### Step 13 · Start with PM2
```bash
cd /var/www/spendly-api
pm2 start ecosystem.config.js --env production
pm2 save
pm2 startup   # follow the printed command to auto-start on reboot
```

Check status:
```bash
pm2 status
pm2 logs spendly-api --lines 50
```

---

## PHASE 5 — Deploy Frontend

### Step 14 · Upload frontend files
```bash
# On your LOCAL machine:
scp ./expense-tracker/frontend/index.html spendly@YOUR_SERVER_IP:/home/spendly/

# On server:
sudo mkdir -p /var/www/spendly
sudo cp /home/spendly/index.html /var/www/spendly/
sudo chown -R www-data:www-data /var/www/spendly
```

> ⚠️  Edit `index.html` line with `const BASE_URL` and set it to `/api`
> (already set correctly in the file — leave it as is for same-domain hosting)

---

## PHASE 6 — Configure Nginx

### Step 15 · Install Nginx config
```bash
sudo cp /home/spendly/nginx/spendly.conf /etc/nginx/sites-available/spendly
sudo ln -s /etc/nginx/sites-available/spendly /etc/nginx/sites-enabled/spendly
sudo rm -f /etc/nginx/sites-enabled/default   # remove default site

# Test config
sudo nginx -t
```

### Step 16 · Point your domain to the server
In your domain registrar / DNS provider, add:
```
Type    Name    Value
A       @       YOUR_SERVER_IP
A       www     YOUR_SERVER_IP
```
Wait 2–30 minutes for DNS to propagate.

### Step 17 · Install SSL certificate (Let's Encrypt — free)
```bash
sudo apt install -y certbot python3-certbot-nginx

sudo certbot --nginx -d yourdomain.com -d www.yourdomain.com
# Follow prompts: enter email, agree to TOS, choose redirect option 2

# Auto-renewal test
sudo certbot renew --dry-run
```

### Step 18 · Restart Nginx
```bash
sudo systemctl restart nginx
sudo systemctl status nginx   # should show "active (running)"
```

---

## PHASE 7 — Verify Everything Works

### Step 19 · Run end-to-end checks
```bash
# 1. API health check
curl https://yourdomain.com/health
# Expected: {"status":"ok","ts":"..."}

# 2. Register a test user
curl -X POST https://yourdomain.com/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"name":"Test","email":"test@test.com","password":"test123"}'
# Expected: {"accessToken":"...","user":{...}}

# 3. Open browser
# Visit https://yourdomain.com  → should see Spendly login screen
```

---

## PHASE 8 — Firewall (UFW)

### Step 20 · Lock down the server
```bash
sudo ufw allow OpenSSH
sudo ufw allow 'Nginx Full'
sudo ufw --force enable
sudo ufw status
```

---

## 🔄 Update / Redeploy

```bash
# Pull new code
cd /home/spendly/spendly-api
git pull

# Install any new deps
npm install --production

# Copy to production
sudo cp -r * /var/www/spendly-api/

# Restart API (zero-downtime reload)
pm2 reload spendly-api

# Update frontend
sudo cp /home/spendly/index.html /var/www/spendly/index.html
```

---

## 📊 Monitoring

```bash
pm2 monit                      # live dashboard
pm2 logs spendly-api           # tail logs
sudo tail -f /var/log/nginx/spendly_error.log
mysql -u expense_user -p expense_tracker -e "SELECT COUNT(*) FROM expenses;"
```

---

## 🛡️ Production Checklist

- [ ] Strong DB password set
- [ ] JWT secrets are 64+ random chars
- [ ] .env file NOT in git (add to .gitignore)
- [ ] SSL certificate installed and auto-renewing
- [ ] UFW firewall enabled
- [ ] PM2 startup script enabled (survives reboots)
- [ ] Daily MySQL backups scheduled (see below)

### Automated daily MySQL backup
```bash
# Add to crontab: crontab -e
0 2 * * * mysqldump -u expense_user -pStrongPassw0rd! expense_tracker | gzip > /home/spendly/backups/db_$(date +\%Y\%m\%d).sql.gz
```

---

## 🏗️ Optional: Docker Compose (alternative deployment)

```yaml
# docker-compose.yml
version: '3.9'
services:
  mysql:
    image: mysql:8
    environment:
      MYSQL_DATABASE: expense_tracker
      MYSQL_USER: expense_user
      MYSQL_PASSWORD: StrongPassw0rd!
      MYSQL_ROOT_PASSWORD: RootPassw0rd!
    volumes:
      - mysql_data:/var/lib/mysql
      - ./database/schema.sql:/docker-entrypoint-initdb.d/schema.sql

  api:
    build: ./backend
    environment:
      DB_HOST: mysql
      DB_USER: expense_user
      DB_PASSWORD: StrongPassw0rd!
      DB_NAME: expense_tracker
      JWT_SECRET: your_jwt_secret
      JWT_REFRESH_SECRET: your_refresh_secret
      NODE_ENV: production
    ports: ["5000:5000"]
    depends_on: [mysql]

  nginx:
    image: nginx:alpine
    ports: ["80:80","443:443"]
    volumes:
      - ./frontend:/usr/share/nginx/html:ro
      - ./nginx/spendly.conf:/etc/nginx/conf.d/default.conf:ro
    depends_on: [api]

volumes:
  mysql_data:
```

```bash
docker-compose up -d
```

---

## Estimated Costs (monthly)

| Provider       | Tier             | Cost    |
|----------------|------------------|---------|
| Hetzner CX21   | 2 vCPU / 4GB RAM | ~€4/mo  |
| DigitalOcean   | Basic Droplet    | ~$12/mo |
| AWS EC2 t3.small | 2 vCPU / 2GB   | ~$17/mo |
| SSL (Let's Encrypt) | —          | Free    |
| Domain name    | .com/.app        | ~$12/yr |
