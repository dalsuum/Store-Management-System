const { sequelize } = require('../config/database');
const { DataTypes } = require('sequelize');

// Import models
const User = require('./User')(sequelize, DataTypes);
const Category = require('./Category')(sequelize, DataTypes);
const Product = require('./Product')(sequelize, DataTypes);
const Order = require('./Order')(sequelize, DataTypes);
const OrderItem = require('./OrderItem')(sequelize, DataTypes);
const UserAnalytics = require('./UserAnalytics')(sequelize, DataTypes);
const SystemConfig = require('./SystemConfig')(sequelize, DataTypes);
const SalesReport = require('./SalesReport')(sequelize, DataTypes);
const Currency = require('./Currency')(sequelize, DataTypes);

// Define associations
const associations = () => {
  // User associations
  User.hasMany(Order, { foreignKey: { name: 'user_id', allowNull: true } });
  User.hasMany(UserAnalytics, { foreignKey: 'user_id' });

  // Category associations
  Category.hasMany(Product, { foreignKey: 'category_id' });

  // Product associations
  Product.belongsTo(Category, { foreignKey: 'category_id' });
  Product.hasMany(OrderItem, { foreignKey: 'product_id' });
  Product.hasMany(UserAnalytics, { foreignKey: 'product_id' });

  // Order associations
  Order.belongsTo(User, { foreignKey: { name: 'user_id', allowNull: true } });
  Order.hasMany(OrderItem, { foreignKey: 'order_id' });

  // OrderItem associations
  OrderItem.belongsTo(Order, { foreignKey: 'order_id' });
  OrderItem.belongsTo(Product, { foreignKey: 'product_id' });

  // UserAnalytics associations
  UserAnalytics.belongsTo(User, { foreignKey: 'user_id' });
  UserAnalytics.belongsTo(Product, { foreignKey: 'product_id' });
};

// Call associations
associations();

// Sync database
const syncDatabase = async () => {
  try {
    await sequelize.sync({ alter: true });
    console.log('📊 Database synchronized successfully');
  } catch (error) {
    console.error('❌ Error synchronizing database:', error);
  }
};

module.exports = {
  sequelize,
  syncDatabase,
  User,
  Category,
  Product,
  Order,
  OrderItem,
  UserAnalytics,
  SystemConfig,
  SalesReport,
  Currency
};
