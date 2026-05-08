# Store Management System

A full-stack retail ERP and interactive digital display system for modern point-of-sale operations. Supports guest and authenticated ordering, real-time inventory management, multi-currency pricing, nutritional tracking, and a comprehensive admin analytics dashboard.

---

## Table of Contents

- [Architecture](#architecture)
- [Tech Stack](#tech-stack)
- [Pages & Routes](#pages--routes)
- [Features](#features)
- [Prerequisites](#prerequisites)
- [Installation & Setup](#installation--setup)
- [Environment Variables](#environment-variables)
- [Database Setup](#database-setup)
- [Running the Application](#running-the-application)
- [API Overview](#api-overview)
- [Business Logic](#business-logic)
- [Project Structure](#project-structure)
- [Deployment](#deployment)
- [Security](#security)
- [Contributing](#contributing)
- [License](#license)

---

## Architecture

Three-tier web application:

```
┌──────────────────────────────────────────────────────────┐
│  Frontend  │  React 18 + Tailwind CSS  │  Port 3001       │
├──────────────────────────────────────────────────────────┤
│  Backend   │  Node.js + Express.js     │  Port 8000       │
├──────────────────────────────────────────────────────────┤
│  Database  │  MySQL 8.0 + Sequelize    │  Port 3306       │
└──────────────────────────────────────────────────────────┘
```

---

## Tech Stack

| Layer    | Technology                                              |
|----------|---------------------------------------------------------|
| Frontend | React 18, Tailwind CSS 3, React Router 6, Axios        |
| Backend  | Node.js, Express.js 4.18, Sequelize 6, JWT             |
| Database | MySQL 8.0                                              |
| Security | Helmet.js, bcryptjs, Joi, express-rate-limit, CORS     |
| Tooling  | Nodemon, Concurrently, Jest, jsPDF, html2canvas, XLSX  |

---

## Pages & Routes

### Customer-Facing Pages

| Page                  | Route                            | Description                                              |
|-----------------------|----------------------------------|----------------------------------------------------------|
| Product Catalog       | `/customer`                      | Browse all products with real-time pricing               |
| Shopping Cart         | `/customer/cart`                 | Review cart items, adjust quantities or weights          |
| Checkout              | `/customer/checkout`             | Complete order — guest name or authenticated checkout    |
| Order Confirmation    | `/customer/confirmation/:orderId`| Digital receipt with print / PDF download option         |
| Customer Login        | `/customer/login`                | Login via User ID or QR code scan                        |
| Customer Dashboard    | `/customer/dashboard`            | Personal purchase history and nutritional analytics      |
| Customer Profile      | `/customer/profile`              | View and edit profile, payment info                      |

### Admin Pages

| Page                  | Route                    | Description                                              |
|-----------------------|--------------------------|----------------------------------------------------------|
| Admin Login           | `/login`                 | Staff and admin login                                    |
| Dashboard             | `/admin`                 | KPI overview — orders, revenue, top products            |
| Products              | `/admin/products`        | Full product and category CRUD                           |
| Orders                | `/admin/orders`          | Live order list with 10-second polling and auto-print    |
| Users                 | `/admin/users`           | User management and role assignment                      |
| Analytics             | `/admin/analytics`       | Sales trends, user behavior, top-selling items           |
| Settings              | `/admin/settings`        | Printer selection, auto-print toggle, store config       |
| Currency Settings     | `/admin/currencies`      | Manage supported currencies and exchange rates           |

---

## Features

### Guest Checkout (No Account Required)
Walk-in customers can place orders without registering.

1. Browse the catalog and add items to cart
2. At checkout, enter a **name or staff ID** (up to 50 characters)
3. Order is processed: stock is deducted, receipt is generated
4. Confirmation page shows a printable/downloadable receipt
5. Guest orders appear in the Admin Orders list labelled **Guest**

### POS Printer & Auto-Print
Configure under **Admin → Settings → System**.

| Setting              | Description                                                    |
|----------------------|----------------------------------------------------------------|
| Printer Selection    | Choose from the system's installed printers                    |
| Auto Print New Orders| Toggle ON — every new order prints automatically on arrival    |

- Live badge in the Orders header shows **Auto Print: ON / OFF**
- New orders polled every 10 seconds; receipt prints silently when auto-print is ON
- Manual print always available from the order detail modal

### Dual Pricing System
Products can be sold by weight (kg) or by unit — switchable per product.

### Multi-Currency Support
Full currency management with exchange rate configuration from the admin panel.

### Nutritional / Calorie Tracking
Automatic calorie calculation based on product data. Customers see per-order nutritional summaries.

### Analytics & Reporting
- Daily, weekly, and monthly sales reports
- Top products by revenue and volume
- Per-customer purchase frequency and spend
- Export to Excel (XLSX) and PDF

### Role-Based Access Control (RBAC)
Three roles: **admin**, **staff**, **customer** — each with scoped API permissions.

---

## Prerequisites

- **Node.js** 16 or higher
- **MySQL** 8.0 or higher
- **XAMPP** (Windows local development) or any environment with MySQL
- **npm** 8 or higher

---

## Installation & Setup

```bash
# 1. Clone the repository
git clone https://github.com/dalsuum/Store-Management-System.git
cd Store-Management-System

# 2. Install all dependencies (root, backend, frontend)
npm run install-all
```

---

## Environment Variables

### Backend — `backend/.env`

Copy the example and fill in your values:

```bash
cp backend/.env.example backend/.env
```

| Variable     | Description                          | Example                        |
|--------------|--------------------------------------|--------------------------------|
| `DB_HOST`    | MySQL host                           | `localhost`                    |
| `DB_PORT`    | MySQL port                           | `3306`                         |
| `DB_NAME`    | Database name                        | `retail_erp`                   |
| `DB_USER`    | Database user                        | `root`                         |
| `DB_PASSWORD`| Database password                    | *(leave empty for XAMPP dev)*  |
| `JWT_SECRET` | Secret key for signing JWT tokens    | *(use a long random string)*   |
| `PORT`       | Backend API port                     | `8000`                         |
| `NODE_ENV`   | Environment                          | `development` / `production`   |

> **Never commit `backend/.env` to source control.** It is excluded by `.gitignore`.

### Frontend — `frontend/.env`

```bash
cp frontend/.env.example frontend/.env
```

| Variable                | Description          | Example                        |
|-------------------------|----------------------|--------------------------------|
| `REACT_APP_API_URL`     | Backend API base URL | `http://localhost:8000/api`    |
| `PORT`                  | React dev server port| `3001`                         |

---

## Database Setup

```bash
# 1. Start MySQL (via XAMPP or system service)

# 2. Create the database
mysql -u root -e "CREATE DATABASE IF NOT EXISTS retail_erp;"

# 3. Import the full schema
mysql -u root retail_erp < database/schema-complete.sql

# 4. (Optional) Seed currency data
mysql -u root retail_erp < database/seed-currencies.sql
```

The backend also auto-syncs Sequelize models on startup (`sync({ alter: true })`), which creates or updates tables automatically.

### Default Admin Account

Created automatically on first backend start:

| Field    | Value      |
|----------|------------|
| User ID  | `ADMIN001` |
| Password | `admin123` |

**Change this password immediately after first login in any non-development environment.**

---

## Running the Application

### Development (both servers together)

```bash
npm run dev
```

### Backend only

```bash
cd backend
npm run dev     # http://localhost:8000
```

### Frontend only

```bash
cd frontend
npm start       # http://localhost:3001
```

### Health check

```
GET http://localhost:8000/api/health
```

---

## API Overview

All API endpoints are prefixed with `/api`.

| Resource    | Base Path            | Auth Required |
|-------------|----------------------|---------------|
| Auth        | `/api/auth`          | No (login/register) |
| Products    | `/api/products`      | Read: No / Write: Staff+ |
| Orders      | `/api/orders`        | Customer+     |
| Guest Orders| `/api/orders/guest`  | No            |
| Users       | `/api/users`         | Admin         |
| Analytics   | `/api/analytics`     | Customer+     |
| Config      | `/api/config`        | Admin         |
| Currencies  | `/api/currencies`    | Read: No / Write: Admin |
| Printers    | `/api/printers`      | Admin         |

Authentication uses **Bearer JWT tokens** in the `Authorization` header:

```
Authorization: Bearer <token>
```

---

## Business Logic

### Price Calculation

```
Item Total  = (Weight_kg × Price_per_kg)  OR  (Quantity × Price_per_unit)
Tax         = Order_Subtotal × 0.08
Grand Total = Order_Subtotal + Tax
```

### Calorie Calculation

```
Item Calories = (Weight_g × Calories_per_100g / 100)  OR  (Quantity × Calories_per_unit)
Order Calories = Σ Item_Calories
```

### Order Processing Flow

**Authenticated order:**
1. JWT verified → user profile loaded
2. Cart submitted → backend validates stock
3. Stock deducted → order created → analytics updated
4. Receipt generated → auto-print triggered (if enabled)

**Guest order:**
1. No login required — cart submitted with `guest_name`
2. Backend validates input → order created (`user_id = null`)
3. Stock deducted → receipt generated → auto-print triggered (if enabled)

---

## Project Structure

```
Store Management System/
├── backend/
│   ├── config/
│   │   └── database.js          # Sequelize connection + pooling
│   ├── middleware/
│   │   └── auth.js              # JWT verification + RBAC
│   ├── models/                  # Sequelize ORM models
│   │   ├── User.js
│   │   ├── Product.js
│   │   ├── Order.js
│   │   ├── OrderItem.js
│   │   ├── Category.js
│   │   ├── UserAnalytics.js
│   │   ├── SystemConfig.js
│   │   ├── Currency.js
│   │   └── index.js
│   ├── routes/                  # Express route handlers
│   │   ├── auth.js
│   │   ├── products.js
│   │   ├── orders.js            # Includes /guest POST & GET
│   │   ├── analytics.js
│   │   ├── users.js
│   │   ├── config.js
│   │   ├── currencies.js
│   │   └── printers.js
│   ├── services/                # Business logic layer
│   ├── uploads/                 # User-uploaded files (not committed)
│   ├── .env.example             # Environment variable template
│   └── index.js                 # Server entry point
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── pages/
│   │   │   ├── Admin/           # Dashboard, Products, Orders, Users,
│   │   │   │                    # Analytics, Settings, CurrencySettings
│   │   │   └── Customer/        # ProductCatalog, ShoppingCart,
│   │   │                        # Checkout, OrderConfirmation,
│   │   │                        # UserDashboard, CustomerProfile
│   │   ├── Auth/                # Login, CustomerLogin
│   │   ├── components/          # Layout, UI components
│   │   ├── contexts/            # AuthContext, CurrencyContext
│   │   └── services/            # Axios API client
│   └── .env.example
├── database/
│   ├── schema-complete.sql      # Full schema (use this)
│   ├── schema.sql               # Base schema
│   ├── create-tables.sql
│   └── seed-currencies.sql
├── DEPLOYMENT.md
├── SECURITY_HARDENING.md
├── LICENSE
└── README.md
```

---

## Deployment

See [DEPLOYMENT.md](DEPLOYMENT.md) for full step-by-step production and Docker deployment instructions.

---

## Security

See [SECURITY_HARDENING.md](SECURITY_HARDENING.md) for the complete security hardening checklist.

Key practices implemented:
- JWT Bearer token authentication
- bcryptjs password hashing (cost factor 12)
- Joi input validation on all endpoints
- Parameterized queries via Sequelize (SQL injection prevention)
- Helmet.js HTTP security headers
- express-rate-limit on all API routes
- CORS allowlist configuration

---

## Contributing

1. Fork the repository
2. Create a feature branch: `git checkout -b feature/your-feature`
3. Commit with a descriptive message: `git commit -m "feat: add X"`
4. Push to your fork: `git push origin feature/your-feature`
5. Open a Pull Request

Please follow the existing code style and include tests for new features.

---

## License

This project is licensed under the **MIT License** — see [LICENSE](LICENSE) for details.

---

**Store Management System v1.1.0** — Retail ERP & Interactive Digital Display Platform
