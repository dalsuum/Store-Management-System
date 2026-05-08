-- Complete Retail ERP Database Schema
-- Includes all tables for full functionality

-- Users Table
CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id VARCHAR(50) UNIQUE NOT NULL,
    qr_code VARCHAR(255) UNIQUE,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(100) UNIQUE,
    phone VARCHAR(20),
    role ENUM('customer', 'admin', 'staff') DEFAULT 'customer',
    password_hash VARCHAR(255) NOT NULL,
    address TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Categories Table
CREATE TABLE IF NOT EXISTS categories (
    id INT AUTO_INCREMENT PRIMARY KEY,
    category_id VARCHAR(50) UNIQUE NOT NULL,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    image_url VARCHAR(255),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Products Table (Enhanced for KG-based pricing)
CREATE TABLE IF NOT EXISTS products (
    id INT AUTO_INCREMENT PRIMARY KEY,
    product_id VARCHAR(50) UNIQUE NOT NULL,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    category_id VARCHAR(50),
    price_per_unit DECIMAL(10, 2),
    price_per_kg DECIMAL(10, 2),
    stock_quantity INT DEFAULT 0,
    stock_weight_kg DECIMAL(10, 3) DEFAULT 0,
    calories_per_unit INT DEFAULT 0,
    calories_per_kg DECIMAL(10, 2) DEFAULT 0,
    unit_of_measure VARCHAR(20) DEFAULT 'pieces',
    image_url VARCHAR(255),
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (category_id) REFERENCES categories(category_id)
);

-- Orders Table
CREATE TABLE IF NOT EXISTS orders (
    id INT AUTO_INCREMENT PRIMARY KEY,
    order_number VARCHAR(50) UNIQUE NOT NULL,
    user_id VARCHAR(50),
    total_amount DECIMAL(10, 2) NOT NULL,
    total_calories DECIMAL(10, 2) DEFAULT 0,
    status ENUM('pending', 'processing', 'completed', 'cancelled') DEFAULT 'pending',
    payment_method ENUM('cash', 'card', 'upi', 'other') DEFAULT 'cash',
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(user_id)
);

-- Order Items Table (Enhanced for KG-based orders)
CREATE TABLE IF NOT EXISTS order_items (
    id INT AUTO_INCREMENT PRIMARY KEY,
    order_id INT,
    product_id INT,
    quantity INT DEFAULT 1,
    weight_kg DECIMAL(10, 3) DEFAULT 0,
    unit_price DECIMAL(10, 2) NOT NULL,
    total_price DECIMAL(10, 2) NOT NULL,
    calories_total DECIMAL(10, 2) DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (order_id) REFERENCES orders(id),
    FOREIGN KEY (product_id) REFERENCES products(id)
);

-- User Analytics Table (NEW)
CREATE TABLE IF NOT EXISTS user_analytics (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id VARCHAR(50) NOT NULL,
    product_id VARCHAR(50) NOT NULL,
    purchase_count INT DEFAULT 1,
    total_quantity DECIMAL(10, 3) DEFAULT 0,
    total_weight_kg DECIMAL(10, 3) DEFAULT 0,
    total_spent DECIMAL(10, 2) DEFAULT 0,
    total_calories DECIMAL(10, 2) DEFAULT 0,
    last_purchase_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    first_purchase_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(user_id),
    FOREIGN KEY (product_id) REFERENCES products(product_id),
    UNIQUE KEY unique_user_product (user_id, product_id)
);

-- Sales Reports Table (NEW)
CREATE TABLE IF NOT EXISTS sales_reports (
    id INT AUTO_INCREMENT PRIMARY KEY,
    report_type ENUM('daily', 'weekly', 'monthly') NOT NULL,
    report_date DATE NOT NULL,
    total_orders INT DEFAULT 0,
    total_revenue DECIMAL(12, 2) DEFAULT 0,
    total_calories DECIMAL(12, 2) DEFAULT 0,
    unique_customers INT DEFAULT 0,
    top_products JSON,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY unique_report (report_type, report_date)
);

-- System Configuration Table (NEW)
CREATE TABLE IF NOT EXISTS system_config (
    id INT AUTO_INCREMENT PRIMARY KEY,
    config_key VARCHAR(100) UNIQUE NOT NULL,
    config_value TEXT,
    config_type ENUM('string', 'number', 'boolean', 'json') DEFAULT 'string',
    description TEXT,
    is_editable BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Insert default admin user
INSERT IGNORE INTO users (user_id, name, email, password_hash, role, qr_code) 
VALUES ('ADMIN001', 'System Administrator', 'admin@retailerp.com', '$2a$10$YourHashedPasswordHere', 'admin', 'ADMIN001');

-- Insert default categories
INSERT IGNORE INTO categories (category_id, name, description) VALUES
('CAT001', 'Electronics', 'Electronic devices and accessories'),
('CAT002', 'Groceries', 'Food items and daily necessities'),
('CAT003', 'Clothing', 'Apparel and fashion items'),
('CAT004', 'Beverages', 'Drinks and liquids'),
('CAT005', 'Snacks', 'Quick bites and confectionery'),
('CAT006', 'Dairy', 'Milk and dairy products'),
('CAT007', 'Bakery', 'Fresh bread and baked goods'),
('CAT008', 'Meat', 'Fresh meat and poultry'),
('CAT009', 'Vegetables', 'Fresh vegetables'),
('CAT010', 'Fruits', 'Fresh fruits');

-- Insert default system configuration
INSERT IGNORE INTO system_config (config_key, config_value, config_type, description) VALUES
('store_name', 'Retail ERP Store', 'string', 'Store name for receipts and display'),
('currency', 'USD', 'string', 'Currency symbol for pricing'),
('tax_rate', '0.08', 'number', 'Tax rate as decimal (e.g., 0.08 for 8%)'),
('receipt_header', 'Thank you for shopping!', 'string', 'Header text for receipts'),
('receipt_footer', 'Please come again!', 'string', 'Footer text for receipts'),
('low_stock_threshold', '5', 'number', 'Alert when stock falls below this quantity'),
('auto_backup', 'true', 'boolean', 'Backup database automatically'),
('email_notifications', 'true', 'boolean', 'Receive system alerts via email'),
('session_timeout', '24', 'number', 'Auto-logout after period of inactivity (hours)'),
('password_min_length', '6', 'number', 'Minimum password length for users'),
('require_2fa', 'false', 'boolean', 'Force two-factor authentication for all users');

-- Create indexes for better performance
CREATE INDEX idx_users_user_id ON users(user_id);
CREATE INDEX idx_products_category_id ON products(category_id);
CREATE INDEX idx_orders_user_id ON orders(user_id);
CREATE INDEX idx_order_items_order_id ON order_items(order_id);
CREATE INDEX idx_order_items_product_id ON order_items(product_id);
CREATE INDEX idx_user_analytics_user_id ON user_analytics(user_id);
CREATE INDEX idx_user_analytics_product_id ON user_analytics(product_id);
CREATE INDEX idx_sales_reports_date ON sales_reports(report_date);
CREATE INDEX idx_system_config_key ON system_config(config_key);
