# Security Hardening Procedure

This document describes the security hardening steps for the Store Management System in production. Work through each section before going live and review periodically.

---

## Table of Contents

- [Secrets & Credentials](#secrets--credentials)
- [Authentication & Authorization](#authentication--authorization)
- [Database Security](#database-security)
- [API & Backend Security](#api--backend-security)
- [Frontend Security](#frontend-security)
- [Web Server (Nginx) Security](#web-server-nginx-security)
- [Server / OS Hardening](#server--os-hardening)
- [File Upload Security](#file-upload-security)
- [Dependency Management](#dependency-management)
- [Logging & Monitoring](#logging--monitoring)
- [Security Checklist Summary](#security-checklist-summary)

---

## Secrets & Credentials

### 1. Change default admin credentials immediately

The system seeds a default admin account on first run:
- User ID: `ADMIN001`
- Password: `admin123`

**Action:** Log in and change the password before the system is reachable from a network.

### 2. Use a strong, unique JWT secret

The default `JWT_SECRET` placeholder in `.env.example` must be replaced with a cryptographically random string of at least 48 characters.

```bash
openssl rand -base64 48
```

Store the output as `JWT_SECRET` in `backend/.env`. Never reuse secrets across environments.

### 3. Protect environment files

```bash
# Restrict read permissions to the application user only
chmod 600 backend/.env
chmod 600 frontend/.env
```

Confirm both files are listed in `.gitignore` before every commit:

```bash
git check-ignore backend/.env frontend/.env
```

### 4. Never commit secrets

Files excluded from version control in `.gitignore`:

```
backend/.env
frontend/.env
frontend/src/.env
backend/uploads/
node_modules/
```

If a secret is ever accidentally committed, treat it as compromised: rotate it immediately, rewrite git history with `git filter-repo`, and force-push.

---

## Authentication & Authorization

### 5. Enforce strong passwords

Add a password policy to the registration endpoint (`backend/routes/auth.js`). Minimum requirements:
- 8+ characters
- At least one uppercase letter
- At least one number
- At least one special character

Example Joi rule:
```js
password: Joi.string()
  .min(8)
  .pattern(/^(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*])/)
  .required()
```

### 6. Set a short JWT expiry

In `backend/.env`:
```
JWT_EXPIRES_IN=1h
```

Implement refresh token rotation for long sessions instead of extending the access token lifetime.

### 7. Verify the RBAC middleware is applied to all protected routes

Review `backend/middleware/auth.js` — every admin and staff route must pass through `authenticate` and `authorize(roles)` middleware. Audit routes list:

```bash
grep -r "router\." backend/routes/ | grep -v "authenticate\|authorize" | grep -v "public"
```

### 8. Lock the guest endpoint scope

`POST /api/orders/guest` must:
- Accept only `guest_name`, cart items, and payment method
- Never accept a `user_id` parameter
- Enforce the same Joi schema as authenticated orders

### 9. Invalidate tokens on logout

Store invalidated JWTs in a short-lived Redis blocklist (TTL = token expiry) or implement token versioning on the user record. The current implementation relies on client-side token deletion — add server-side invalidation for production.

---

## Database Security

### 10. Use a dedicated database user (least privilege)

Never connect with the `root` user in production:

```sql
CREATE USER 'storeapp'@'localhost' IDENTIFIED BY 'StrongPassword!';
GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, INDEX
  ON retail_erp.* TO 'storeapp'@'localhost';
FLUSH PRIVILEGES;
```

Grant `CREATE` and `ALTER` only if Sequelize `sync({ alter: true })` is still enabled. Disable it in production and use migrations instead.

### 11. Disable remote root login

```bash
sudo mysql -u root -p

-- In MySQL prompt:
DELETE FROM mysql.user WHERE User='root' AND Host != 'localhost';
FLUSH PRIVILEGES;
```

### 12. Bind MySQL to localhost only

In `/etc/mysql/mysql.conf.d/mysqld.cnf`:
```ini
bind-address = 127.0.0.1
```

Restart MySQL:
```bash
sudo systemctl restart mysql
```

### 13. Enable MySQL binary logging for audit trail

```ini
[mysqld]
log_bin = /var/log/mysql/mysql-bin.log
expire_logs_days = 7
```

### 14. Encrypt backups

```bash
mysqldump -u storeapp -p retail_erp \
  | gzip \
  | openssl enc -aes-256-cbc -salt -pass pass:$BACKUP_KEY \
  > /backups/retail_erp_$(date +%F).sql.gz.enc
```

---

## API & Backend Security

### 15. Verify Helmet.js is configured

`backend/index.js` must include:

```js
const helmet = require('helmet');
app.use(helmet());
app.use(helmet.hsts({ maxAge: 31536000, includeSubDomains: true }));
```

### 16. Tighten rate limiting

Current rate limit should be tuned per route:

```js
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,  // 15 minutes
  max: 10,                    // 10 login attempts
  message: 'Too many login attempts — try again in 15 minutes'
});
app.use('/api/auth/login', authLimiter);
```

Apply stricter limits to auth endpoints than to read-only product endpoints.

### 17. Validate and sanitize all inputs

Every route handler uses `Joi` schema validation. Do not skip validation for any field, including optional fields. Reject requests that include unexpected fields (`allowUnknown: false`).

### 18. Restrict CORS to known origins

In `backend/index.js`:

```js
app.use(cors({
  origin: ['https://yourdomain.com'],
  methods: ['GET', 'POST', 'PUT', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  credentials: true,
}));
```

Never set `origin: '*'` in production.

### 19. Disable the X-Powered-By header

```js
app.disable('x-powered-by');
```

(Helmet does this automatically.)

### 20. Validate file uploads strictly

In `backend/routes/auth.js` (Multer config):
- Allow only `image/jpeg`, `image/png`, `image/webp`
- Enforce a maximum size of 2 MB
- Store files with a UUID name, never the original filename
- Serve files from a path outside the web root or through an authenticated endpoint

### 21. Prevent path traversal in file serving

Never derive a file path directly from user input. Use `path.basename()` and validate against a whitelist of allowed characters.

---

## Frontend Security

### 22. Never store sensitive data in localStorage

Currently, JWT tokens are stored in `localStorage` via `AuthContext.js`. For higher-security environments, move to `httpOnly` cookies served by the backend.

### 23. Build with `NODE_ENV=production`

Production builds:
- Minify and obfuscate JavaScript
- Remove development warnings and source maps
- Enable React's production optimizations

```bash
cd frontend
NODE_ENV=production npm run build
```

### 24. Implement Content Security Policy

In Nginx (or via Helmet on the API for SPA meta-tags):

```nginx
add_header Content-Security-Policy
  "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self' https://yourdomain.com;";
```

### 25. Sanitize any user-generated content before rendering

If admin-entered content (e.g., product descriptions, store name) is ever rendered as HTML, use `DOMPurify` to sanitize first.

---

## Web Server (Nginx) Security

### 26. Hide the Nginx version number

In `/etc/nginx/nginx.conf`:
```nginx
server_tokens off;
```

### 27. Apply security headers

```nginx
add_header X-Frame-Options SAMEORIGIN;
add_header X-Content-Type-Options nosniff;
add_header X-XSS-Protection "1; mode=block";
add_header Referrer-Policy "strict-origin-when-cross-origin";
add_header Permissions-Policy "camera=(), microphone=(), geolocation=()";
```

### 28. Enforce TLS 1.2+ and strong cipher suites

```nginx
ssl_protocols       TLSv1.2 TLSv1.3;
ssl_prefer_server_ciphers on;
ssl_ciphers         ECDHE-ECDSA-AES128-GCM-SHA256:ECDHE-RSA-AES128-GCM-SHA256:...;
ssl_session_cache   shared:SSL:10m;
ssl_session_timeout 10m;
```

Use [Mozilla SSL Configuration Generator](https://ssl-config.mozilla.org/) for an up-to-date cipher list.

### 29. Enable HSTS

```nginx
add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;
```

### 30. Block access to hidden files

```nginx
location ~ /\. {
    deny all;
    access_log off;
    log_not_found off;
}
```

---

## Server / OS Hardening

### 31. Keep packages updated

```bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y unattended-upgrades
sudo dpkg-reconfigure --priority=low unattended-upgrades
```

### 32. Configure a firewall (UFW)

```bash
sudo ufw default deny incoming
sudo ufw default allow outgoing
sudo ufw allow ssh
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw enable
sudo ufw status
```

Block direct access to port 8000 (the Node.js API) — it should only be reachable through Nginx:

```bash
sudo ufw deny 8000
```

### 33. Disable password SSH login — use SSH keys

In `/etc/ssh/sshd_config`:
```
PasswordAuthentication no
PermitRootLogin no
```

```bash
sudo systemctl restart sshd
```

### 34. Create a non-root application user

```bash
sudo adduser --system --group --no-create-home storeapp
sudo chown -R storeapp:storeapp /var/www/store-management
```

Run the PM2 process as this user.

### 35. Set file permission boundaries

```bash
# Restrict .env files
chmod 600 /var/www/store-management/backend/.env

# Uploads writable only by the app user
chmod 750 /var/www/store-management/backend/uploads
chown storeapp:storeapp /var/www/store-management/backend/uploads

# Frontend build read-only
chmod -R 555 /var/www/store-management/frontend/build
```

---

## File Upload Security

### 36. Validate MIME type server-side

Do not trust the `Content-Type` header alone. Use the `file-type` npm package to verify the actual file signature (magic bytes):

```js
const { fileTypeFromBuffer } = require('file-type');
const allowed = ['image/jpeg', 'image/png', 'image/webp'];
const type = await fileTypeFromBuffer(file.buffer);
if (!type || !allowed.includes(type.mime)) {
  return res.status(400).json({ error: 'Invalid file type' });
}
```

### 37. Store uploads outside the web root

Uploads in `backend/uploads/` are served by the Express static middleware, not Nginx. Ensure no PHP or executable files can be placed there. Use a randomized UUID filename for every uploaded file.

---

## Dependency Management

### 38. Audit dependencies regularly

```bash
# Check for known vulnerabilities
npm audit

# Fix automatically where possible
npm audit fix

# Run in both backend and frontend
cd backend && npm audit
cd ../frontend && npm audit
```

### 39. Pin exact versions in production

Use `npm ci` (not `npm install`) in production and CI pipelines — it installs the exact versions from `package-lock.json`.

### 40. Remove development dependencies from production builds

```bash
cd backend
npm ci --only=production
```

---

## Logging & Monitoring

### 41. Enable structured application logging

Use `winston` or `pino` for structured JSON logs. Log:
- All authentication attempts (success and failure)
- All admin actions (product/user changes)
- All errors with stack traces
- Never log passwords, JWT tokens, or full credit card numbers

### 42. Monitor for anomalies

Set alerts for:
- Sustained 4xx/5xx error rates > 5%
- More than 10 failed login attempts per minute per IP
- PM2 process restarts
- Disk usage > 80%
- MySQL slow queries > 1 second

### 43. Rotate logs

```bash
# /etc/logrotate.d/store-management
/var/www/store-management/logs/*.log {
    daily
    rotate 14
    compress
    missingok
    notifempty
    create 640 storeapp storeapp
}
```

---

## Security Checklist Summary

| # | Item                                        | Priority |
|---|---------------------------------------------|----------|
| 1 | Change default admin password               | Critical |
| 2 | Set strong random JWT_SECRET                | Critical |
| 3 | Set NODE_ENV=production                     | Critical |
| 4 | Restrict CORS to production domain          | Critical |
| 5 | Use dedicated MySQL user (not root)         | Critical |
| 6 | Bind MySQL to localhost                     | Critical |
| 7 | Enable HTTPS with valid certificate         | Critical |
| 8 | Configure firewall — block port 8000        | High     |
| 9 | Disable SSH password login                  | High     |
| 10| Apply all Nginx security headers            | High     |
| 11| Tune rate limiting on auth endpoints        | High     |
| 12| Validate file upload MIME types             | High     |
| 13| Run `npm audit` and fix vulnerabilities     | High     |
| 14| Set up automated database backups           | High     |
| 15| Enable structured logging                   | Medium   |
| 16| Move JWT to httpOnly cookies                | Medium   |
| 17| Implement Content Security Policy           | Medium   |
| 18| Enable HSTS                                 | Medium   |
| 19| Set up monitoring and alerting              | Medium   |
| 20| Encrypt database backups                    | Medium   |

---

*See also: [DEPLOYMENT.md](DEPLOYMENT.md)*
