-- Insert initial currencies
INSERT INTO currencies (code, name, symbol, exchange_rate, is_default, is_active, created_at, updated_at) VALUES
('USD', 'US Dollar', '$', 1.0000, true, true, NOW(), NOW()),
('EUR', 'Euro', '€', 0.8500, false, true, NOW(), NOW()),
('GBP', 'British Pound', '£', 0.7300, false, true, NOW(), NOW()),
('JPY', 'Japanese Yen', '¥', 110.0000, false, true, NOW(), NOW()),
('CAD', 'Canadian Dollar', 'C$', 1.2500, false, true, NOW(), NOW()),
('AUD', 'Australian Dollar', 'A$', 1.3500, false, true, NOW(), NOW()),
('CHF', 'Swiss Franc', 'CHF', 0.9200, false, true, NOW(), NOW()),
('CNY', 'Chinese Yuan', '¥', 6.4500, false, true, NOW(), NOW()),
('INR', 'Indian Rupee', '₹', 74.0000, false, true, NOW(), NOW()),
('SAR', 'Saudi Riyal', '﷼', 3.7500, false, true, NOW(), NOW());
