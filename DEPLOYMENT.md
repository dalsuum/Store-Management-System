# Deployment Procedure

This document covers deployment for the Store Management System in production, VPS/cloud, and Docker environments.

---

## Table of Contents

- [Overview](#overview)
- [Pre-Deployment Checklist](#pre-deployment-checklist)
- [Option A: Manual VPS Deployment (Ubuntu/Debian)](#option-a-manual-vps-deployment-ubuntudebian)
- [Option B: Docker Compose Deployment](#option-b-docker-compose-deployment)
- [Nginx Reverse Proxy Configuration](#nginx-reverse-proxy-configuration)
- [SSL / HTTPS with Let's Encrypt](#ssl--https-with-lets-encrypt)
- [Process Management with PM2](#process-management-with-pm2)
- [Database Production Setup](#database-production-setup)
- [Environment Configuration](#environment-configuration)
- [Post-Deployment Verification](#post-deployment-verification)
- [Updates & Rollbacks](#updates--rollbacks)

---

## Overview

```
Internet → Nginx (443/80) → React build (static files)
                          → Node.js API (PM2, port 8000)
                                      → MySQL 8.0 (port 3306)
```

The React frontend is served as a static build by Nginx. The Node.js backend runs as a managed process under PM2 and is proxied through Nginx. MySQL runs locally or as a managed cloud database.

---

## Pre-Deployment Checklist

Before deploying to production, complete every item on this list:

- [ ] Change default admin password (`ADMIN001` / `admin123`)
- [ ] Set a strong, unique `JWT_SECRET` (minimum 64 random characters)
- [ ] Set `NODE_ENV=production` in backend `.env`
- [ ] Set strong MySQL `DB_PASSWORD` — do not use an empty password
- [ ] Update `REACT_APP_API_URL` in frontend `.env` to the production API URL
- [ ] Update CORS `origin` in `backend/index.js` to the production frontend domain
- [ ] Confirm `.gitignore` excludes all `.env` files before any push
- [ ] Remove or disable `backend/scripts/seedAdminUser()` auto-seeding after first run
- [ ] Enable HTTPS and redirect HTTP to HTTPS
- [ ] Confirm upload directory permissions are restricted
- [ ] Review and apply all items in [SECURITY_HARDENING.md](SECURITY_HARDENING.md)

---

## Option A: Manual VPS Deployment (Ubuntu/Debian)

### 1. Provision the server

Minimum recommended specs:
- 2 vCPU, 2 GB RAM
- Ubuntu 22.04 LTS
- 20 GB SSD

### 2. Install system dependencies

```bash
# Update packages
sudo apt update && sudo apt upgrade -y

# Install Node.js 18 LTS
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt install -y nodejs

# Install MySQL 8.0
sudo apt install -y mysql-server
sudo mysql_secure_installation

# Install Nginx
sudo apt install -y nginx

# Install PM2 globally
sudo npm install -g pm2

# Install Git
sudo apt install -y git
```

### 3. Clone the repository

```bash
sudo mkdir -p /var/www/store-management
sudo chown $USER:$USER /var/www/store-management

git clone https://github.com/dalsuum/Store-Management-System.git /var/www/store-management
cd /var/www/store-management
```

### 4. Configure environment variables

```bash
# Backend
cp backend/.env.example backend/.env
nano backend/.env
# Fill in: DB_HOST, DB_NAME, DB_USER, DB_PASSWORD, JWT_SECRET, PORT=8000, NODE_ENV=production

# Frontend
cp frontend/.env.example frontend/.env
nano frontend/.env
# Set: REACT_APP_API_URL=https://yourdomain.com/api
```

### 5. Install dependencies and build

```bash
# Install all dependencies
npm run install-all

# Build the React frontend for production
cd frontend
npm run build
cd ..
```

The build output will be at `frontend/build/`.

### 6. Set up the database

```bash
# Log into MySQL and create the database + user
sudo mysql -u root -p

-- In the MySQL prompt:
CREATE DATABASE retail_erp CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'storeapp'@'localhost' IDENTIFIED BY 'StrongPassword123!';
GRANT ALL PRIVILEGES ON retail_erp.* TO 'storeapp'@'localhost';
FLUSH PRIVILEGES;
EXIT;

# Import the schema
mysql -u storeapp -p retail_erp < /var/www/store-management/database/schema-complete.sql
mysql -u storeapp -p retail_erp < /var/www/store-management/database/seed-currencies.sql
```

### 7. Start the backend with PM2

```bash
cd /var/www/store-management/backend
pm2 start index.js --name "store-api" --env production
pm2 save
pm2 startup   # Follow the instructions printed to enable auto-start on reboot
```

### 8. Configure Nginx

See [Nginx Reverse Proxy Configuration](#nginx-reverse-proxy-configuration) below.

---

## Option B: Docker Compose Deployment

Create a `docker-compose.yml` in the project root:

```yaml
version: "3.9"

services:
  db:
    image: mysql:8.0
    restart: always
    environment:
      MYSQL_ROOT_PASSWORD: ${MYSQL_ROOT_PASSWORD}
      MYSQL_DATABASE: retail_erp
      MYSQL_USER: storeapp
      MYSQL_PASSWORD: ${DB_PASSWORD}
    volumes:
      - db_data:/var/lib/mysql
      - ./database/schema-complete.sql:/docker-entrypoint-initdb.d/01-schema.sql
      - ./database/seed-currencies.sql:/docker-entrypoint-initdb.d/02-seed.sql
    healthcheck:
      test: ["CMD", "mysqladmin", "ping", "-h", "localhost"]
      interval: 10s
      timeout: 5s
      retries: 5

  backend:
    build:
      context: ./backend
      dockerfile: Dockerfile
    restart: always
    depends_on:
      db:
        condition: service_healthy
    env_file:
      - backend/.env
    ports:
      - "8000:8000"
    volumes:
      - uploads:/app/uploads

  frontend:
    build:
      context: ./frontend
      dockerfile: Dockerfile
    restart: always
    ports:
      - "80:80"
      - "443:443"
    depends_on:
      - backend
    volumes:
      - /etc/letsencrypt:/etc/letsencrypt:ro

volumes:
  db_data:
  uploads:
```

Create `backend/Dockerfile`:

```dockerfile
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production
COPY . .
EXPOSE 8000
CMD ["node", "index.js"]
```

Create `frontend/Dockerfile`:

```dockerfile
FROM node:18-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM nginx:alpine
COPY --from=build /app/build /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
```

Run:

```bash
docker compose up -d
docker compose logs -f
```

---

## Nginx Reverse Proxy Configuration

Create `/etc/nginx/sites-available/store-management`:

```nginx
server {
    listen 80;
    server_name yourdomain.com www.yourdomain.com;
    return 301 https://$host$request_uri;
}

server {
    listen 443 ssl http2;
    server_name yourdomain.com www.yourdomain.com;

    ssl_certificate     /etc/letsencrypt/live/yourdomain.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/yourdomain.com/privkey.pem;
    ssl_protocols       TLSv1.2 TLSv1.3;
    ssl_ciphers         HIGH:!aNULL:!MD5;

    # Serve React build
    root /var/www/store-management/frontend/build;
    index index.html;

    location / {
        try_files $uri $uri/ /index.html;
    }

    # Proxy API requests to Node.js backend
    location /api/ {
        proxy_pass         http://127.0.0.1:8000;
        proxy_http_version 1.1;
        proxy_set_header   Upgrade $http_upgrade;
        proxy_set_header   Connection 'upgrade';
        proxy_set_header   Host $host;
        proxy_set_header   X-Real-IP $remote_addr;
        proxy_set_header   X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header   X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }

    # Limit upload size
    client_max_body_size 5M;

    # Security headers
    add_header X-Frame-Options SAMEORIGIN;
    add_header X-Content-Type-Options nosniff;
    add_header X-XSS-Protection "1; mode=block";
    add_header Referrer-Policy "strict-origin-when-cross-origin";
}
```

Enable and reload:

```bash
sudo ln -s /etc/nginx/sites-available/store-management /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl reload nginx
```

---

## SSL / HTTPS with Let's Encrypt

```bash
sudo apt install -y certbot python3-certbot-nginx

sudo certbot --nginx -d yourdomain.com -d www.yourdomain.com

# Certbot auto-renews; verify the timer is active:
sudo systemctl status certbot.timer
```

---

## Process Management with PM2

```bash
# Start
pm2 start /var/www/store-management/backend/index.js --name "store-api"

# View status
pm2 status

# View logs
pm2 logs store-api

# Restart
pm2 restart store-api

# Stop
pm2 stop store-api

# Auto-start on server reboot
pm2 save
pm2 startup
```

---

## Database Production Setup

```sql
-- Create dedicated app user (least privilege)
CREATE USER 'storeapp'@'localhost' IDENTIFIED BY 'StrongPassword!';
GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, INDEX
  ON retail_erp.* TO 'storeapp'@'localhost';
FLUSH PRIVILEGES;
```

### Backups

Automated daily backup with cron:

```bash
# /etc/cron.d/store-db-backup
0 2 * * * root mysqldump -u storeapp -pStrongPassword retail_erp \
  | gzip > /backups/retail_erp_$(date +\%F).sql.gz

# Retain 30 days
0 3 * * * root find /backups -name "*.sql.gz" -mtime +30 -delete
```

---

## Environment Configuration

### Backend `.env` for production

```env
NODE_ENV=production
PORT=8000

DB_HOST=localhost
DB_PORT=3306
DB_NAME=retail_erp
DB_USER=storeapp
DB_PASSWORD=StrongPassword!

JWT_SECRET=<64-character random string — use: openssl rand -base64 48>
JWT_EXPIRES_IN=24h
```

Generate a secure JWT secret:

```bash
openssl rand -base64 48
```

---

## Post-Deployment Verification

```bash
# 1. API health check
curl https://yourdomain.com/api/health

# 2. PM2 process running
pm2 status

# 3. Nginx status
sudo systemctl status nginx

# 4. MySQL status
sudo systemctl status mysql

# 5. Check application logs
pm2 logs store-api --lines 50

# 6. Verify HTTPS redirect
curl -I http://yourdomain.com
# Expect: 301 Moved Permanently → https://

# 7. Test admin login at https://yourdomain.com/login
```

---

## Updates & Rollbacks

### Deploying an update

```bash
cd /var/www/store-management
git pull origin main

# Re-install if package.json changed
npm run install-all

# Rebuild frontend
cd frontend && npm run build && cd ..

# Restart backend (zero-downtime reload)
pm2 reload store-api
```

### Rolling back

```bash
# Find the previous working commit
git log --oneline -10

# Roll back
git checkout <commit-hash>
cd frontend && npm run build && cd ..
pm2 reload store-api
```

---

*See also: [SECURITY_HARDENING.md](SECURITY_HARDENING.md)*
