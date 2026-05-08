const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const bcrypt = require('bcryptjs');
require('dotenv').config({ path: require('path').join(__dirname, '.env') });

const { syncDatabase, User, sequelize } = require('./models');

const authRoutes = require('./routes/auth');
const productRoutes = require('./routes/products');
const orderRoutes = require('./routes/orders');
const analyticsRoutes = require('./routes/analytics');
const userRoutes = require('./routes/users');
const enhancedProductRoutes = require('./routes/enhancedProducts');
const enhancedAnalyticsRoutes = require('./routes/enhancedAnalytics');
const configRoutes = require('./routes/config');
const productCRUDRoutes = require('./routes/productCRUD');
const orderCRUDRoutes = require('./routes/orderCRUD');
const userCRUDRoutes = require('./routes/userCRUD');
const sampleDataRoutes = require('./routes/sampleData');
const currencyRoutes = require('./routes/currencies');
const printerRoutes = require('./routes/printers');

const app = express();

// Security middleware with CORS compatibility
app.use(helmet({
  crossOriginResourcePolicy: { policy: "cross-origin" }
}));

// Rate limiting
const limiter = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000, // 15 minutes
  max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS) || 100,
  message: { error: 'Too many requests from this IP, please try again later.' }
});
app.use('/api/', limiter);

// CORS configuration
const corsOptions = {
  origin: function (origin, callback) {
    const allowedOrigins = process.env.CORS_ORIGIN 
      ? (Array.isArray(process.env.CORS_ORIGIN) ? process.env.CORS_ORIGIN : [process.env.CORS_ORIGIN])
      : ['http://localhost:3000', 'http://localhost:3001'];
    
    // Allow requests with no origin (like mobile apps or curl requests)
    if (!origin) return callback(null, true);
    
    if (allowedOrigins.indexOf(origin) !== -1) {
      callback(null, true);
    } else {
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
  exposedHeaders: ['Content-Range', 'X-Content-Range']
};

app.use(cors(corsOptions));

// Body parsing middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Static files for uploads
app.use('/uploads', express.static('uploads'));

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/products', productRoutes);
app.use('/api/products/crud', productCRUDRoutes);
app.use('/api/products/enhanced', enhancedProductRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/orders/crud', orderCRUDRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/analytics/enhanced', enhancedAnalyticsRoutes);
app.use('/api/users', userRoutes);
app.use('/api/users/crud', userCRUDRoutes);
app.use('/api/config', configRoutes);
app.use('/api/sample-data', sampleDataRoutes);
app.use('/api/currencies', currencyRoutes);
app.use('/api/printers', printerRoutes);

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({ 
    status: 'OK', 
    timestamp: new Date().toISOString(),
    version: '1.0.0'
  });
});

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

// Global error handler
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ 
    error: 'Internal server error',
    message: process.env.NODE_ENV === 'development' ? err.message : 'Something went wrong'
  });
});

const PORT = process.env.PORT || 5000;

const seedAdminUser = async () => {
  const adminExists = await User.findOne({ where: { user_id: 'ADMIN001' } });
  if (!adminExists) {
    const password_hash = await bcrypt.hash('admin123', 12);
    await User.create({
      user_id: 'ADMIN001',
      name: 'Administrator',
      email: 'admin@retailerp.com',
      password_hash,
      role: 'admin'
    });
    console.log('👤 Admin user created: ADMIN001 / admin123');
  }
};

const runGuestOrderMigration = async () => {
  // Make user_id nullable for guest orders (raw SQL bypasses Sequelize alter limitations with FK columns)
  await sequelize.query('ALTER TABLE orders MODIFY COLUMN user_id INT NULL').catch(() => {});
  // Add guest_name column — silently skips if it already exists
  await sequelize.query('ALTER TABLE orders ADD COLUMN guest_name VARCHAR(100) NULL AFTER user_id').catch(() => {});
};

const init = async () => {
  await runGuestOrderMigration();
  await syncDatabase();
  await seedAdminUser();
  app.listen(PORT, () => {
    console.log(`🚀 Retail ERP Server running on port ${PORT}`);
    console.log(`📊 Health check: http://localhost:${PORT}/api/health`);
    console.log(`🌍 Environment: ${process.env.NODE_ENV || 'development'}`);
  });
};

init().catch((err) => {
  console.error('❌ Failed to start server:', err);
  process.exit(1);
});
