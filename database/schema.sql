-- Retail ERP System Database Schema
-- Following ACID compliance and normalization principles

-- Users table for authentication and profiles
CREATE TABLE users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id VARCHAR(50) UNIQUE NOT NULL,
    qr_code VARCHAR(255) UNIQUE,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(100) UNIQUE,
    phone VARCHAR(20),
    role ENUM('customer', 'admin', 'staff') DEFAULT 'customer',
    password_hash VARCHAR(255) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_user_id (user_id),
    INDEX idx_role (role)
);

-- Categories for product organization
CREATE TABLE categories (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    image_url VARCHAR(255),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_name (name)
);

-- Products/Items catalog
CREATE TABLE products (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(200) NOT NULL,
    description TEXT,
    category_id INT,
    sku VARCHAR(50) UNIQUE,
    barcode VARCHAR(50),
    image_url VARCHAR(255),
    pricing_type ENUM('per_kg', 'per_unit') NOT NULL,
    price_per_kg DECIMAL(10,2),
    price_per_unit DECIMAL(10,2),
    stock_quantity DECIMAL(10,3),
    stock_weight DECIMAL(10,3),
    calories_per_100g DECIMAL(8,2),
    calories_per_unit DECIMAL(8,2),
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (category_id) REFERENCES categories(id),
    INDEX idx_name (name),
    INDEX idx_sku (sku),
    INDEX idx_pricing_type (pricing_type),
    INDEX idx_active (is_active)
);

-- Orders table for transactions
CREATE TABLE orders (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    order_number VARCHAR(50) UNIQUE NOT NULL,
    total_amount DECIMAL(10,2) NOT NULL,
    total_calories DECIMAL(10,2),
    status ENUM('pending', 'completed', 'cancelled') DEFAULT 'pending',
    payment_method VARCHAR(50),
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    completed_at TIMESTAMP NULL,
    FOREIGN KEY (user_id) REFERENCES users(id),
    INDEX idx_user_id (user_id),
    INDEX idx_order_number (order_number),
    INDEX idx_status (status),
    INDEX idx_created_at (created_at)
);

-- Order items for detailed transaction records
CREATE TABLE order_items (
    id INT AUTO_INCREMENT PRIMARY KEY,
    order_id INT NOT NULL,
    product_id INT NOT NULL,
    quantity DECIMAL(10,3),
    weight_kg DECIMAL(10,3),
    unit_price DECIMAL(10,2),
    total_price DECIMAL(10,2),
    calories DECIMAL(8,2),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
    FOREIGN KEY (product_id) REFERENCES products(id),
    INDEX idx_order_id (order_id),
    INDEX idx_product_id (product_id)
);

-- User analytics for purchase frequency and habits
CREATE TABLE user_analytics (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    product_id INT NOT NULL,
    purchase_count INT DEFAULT 1,
    total_quantity DECIMAL(10,3),
    total_weight_kg DECIMAL(10,3),
    total_spent DECIMAL(10,2),
    total_calories DECIMAL(10,2),
    last_purchase_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    first_purchase_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
    UNIQUE KEY unique_user_product (user_id, product_id),
    INDEX idx_user_id (user_id),
    INDEX idx_product_id (product_id),
    INDEX idx_purchase_count (purchase_count),
    INDEX idx_last_purchase (last_purchase_date)
);

-- System configuration
CREATE TABLE system_config (
    id INT AUTO_INCREMENT PRIMARY KEY,
    config_key VARCHAR(100) UNIQUE NOT NULL,
    config_value TEXT,
    description TEXT,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_config_key (config_key)
);

-- Sales reports cache for performance
CREATE TABLE sales_reports (
    id INT AUTO_INCREMENT PRIMARY KEY,
    report_type ENUM('daily', 'weekly', 'monthly') NOT NULL,
    report_date DATE NOT NULL,
    total_orders INT DEFAULT 0,
    total_revenue DECIMAL(12,2) DEFAULT 0,
    total_calories DECIMAL(12,2) DEFAULT 0,
    top_products JSON,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY unique_report (report_type, report_date),
    INDEX idx_report_type (report_type),
    INDEX idx_report_date (report_date)
);

-- Insert default admin user (password: admin123)
INSERT INTO users (user_id, name, email, role, password_hash) VALUES 
('ADMIN001', 'System Administrator', 'admin@retailerp.com', 'admin', '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi');

-- Insert default categories
INSERT INTO categories (name, description) VALUES 
('Fruits', 'Fresh fruits and produce'),
('Vegetables', 'Fresh vegetables and greens'),
('Dairy', 'Milk, cheese, and dairy products'),
('Bakery', 'Bread, pastries, and baked goods'),
('Meat', 'Fresh meat and poultry'),
('Beverages', 'Drinks and liquids');

-- Insert system configuration
INSERT INTO system_config (config_key, config_value, description) VALUES 
('store_name', 'Retail ERP Store', 'Store display name'),
('currency', 'USD', 'Default currency'),
('tax_rate', '0.08', 'Sales tax rate'),
('receipt_header', 'Thank you for shopping!', 'Receipt header message'),
('receipt_footer', 'Please come again!', 'Receipt footer message');
