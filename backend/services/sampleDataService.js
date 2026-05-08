const { Product, Category, User, Order, OrderItem, UserAnalytics, SystemConfig } = require('../models');
const bcrypt = require('bcryptjs');

/**
 * Sample Data Service - Creates comprehensive test data
 * ERP standard functionality with realistic sample data
 */
class SampleDataService {
  /**
   * Create all sample data
   * @returns {Promise<Object>} Creation results
   */
  static async createAllSampleData() {
    try {
      console.log('🌱 Creating comprehensive sample data...');
      
      const results = {
        categories: await this.createSampleCategories(),
        products: await this.createSampleProducts(),
        users: await this.createSampleUsers(),
        orders: await this.createSampleOrders(),
        analytics: await this.createSampleAnalytics()
      };

      console.log('✅ Sample data creation completed');
      return {
        success: true,
        data: results,
        message: 'All sample data created successfully'
      };
    } catch (error) {
      throw new Error(`Failed to create sample data: ${error.message}`);
    }
  }

  /**
   * Create sample categories
   * @returns {Promise<Array>} Created categories
   */
  static async createSampleCategories() {
    const categories = [
      { category_id: 'CAT001', name: 'Electronics', description: 'Electronic devices and accessories' },
      { category_id: 'CAT002', name: 'Groceries', description: 'Food items and daily necessities' },
      { category_id: 'CAT003', name: 'Clothing', description: 'Apparel and fashion items' },
      { category_id: 'CAT004', name: 'Beverages', description: 'Drinks and liquids' },
      { category_id: 'CAT005', name: 'Snacks', description: 'Quick bites and confectionery' },
      { category_id: 'CAT006', name: 'Dairy', description: 'Milk and dairy products' },
      { category_id: 'CAT007', name: 'Bakery', description: 'Fresh bread and baked goods' },
      { category_id: 'CAT008', name: 'Meat', description: 'Fresh meat and poultry' },
      { category_id: 'CAT009', name: 'Vegetables', description: 'Fresh vegetables' },
      { category_id: 'CAT010', name: 'Fruits', description: 'Fresh fruits' }
    ];

    const createdCategories = [];
    for (const category of categories) {
      const [created, exists] = await Category.findOrCreate({
        where: { category_id: category.category_id },
        defaults: category
      });
      
      if (created) {
        createdCategories.push(created);
      }
    }

    return createdCategories;
  }

  /**
   * Create sample products
   * @returns {Promise<Array>} Created products
   */
  static async createSampleProducts() {
    const products = [
      // Electronics
      {
        product_id: 'ELEC001',
        name: 'Smartphone Pro Max',
        description: 'Latest flagship smartphone with advanced features',
        category_id: 'CAT001',
        price_per_unit: 999.99,
        price_per_kg: null,
        stock_quantity: 50,
        stock_weight_kg: null,
        calories_per_unit: 0,
        calories_per_kg: null,
        unit_of_measure: 'pieces',
        image_url: '/uploads/products/electronics/phone1.jpg'
      },
      {
        product_id: 'ELEC002',
        name: 'Laptop UltraBook',
        description: 'High-performance laptop for professionals',
        category_id: 'CAT001',
        price_per_unit: 1499.99,
        price_per_kg: null,
        stock_quantity: 25,
        stock_weight_kg: null,
        calories_per_unit: 0,
        calories_per_kg: null,
        unit_of_measure: 'pieces',
        image_url: '/uploads/products/electronics/laptop1.jpg'
      },
      
      // Groceries (weighted items)
      {
        product_id: 'GROC001',
        name: 'Organic Apples',
        description: 'Fresh organic apples from local farm',
        category_id: 'CAT002',
        price_per_unit: null,
        price_per_kg: 4.99,
        stock_quantity: null,
        stock_weight_kg: 100.5,
        calories_per_unit: null,
        calories_per_kg: 52.0,
        unit_of_measure: 'kg',
        image_url: '/uploads/products/groceries/apples.jpg'
      },
      {
        product_id: 'GROC002',
        name: 'Whole Wheat Bread',
        description: 'Freshly baked whole wheat bread',
        category_id: 'CAT002',
        price_per_unit: 3.99,
        price_per_kg: null,
        stock_quantity: 100,
        stock_weight_kg: null,
        calories_per_unit: 265,
        calories_per_kg: null,
        unit_of_measure: 'pieces',
        image_url: '/uploads/products/groceries/bread1.jpg'
      },
      {
        product_id: 'GROC003',
        name: 'Organic Milk',
        description: 'Fresh organic whole milk',
        category_id: 'CAT006',
        price_per_unit: null,
        price_per_kg: 1.29,
        stock_quantity: null,
        stock_weight_kg: 200.0,
        calories_per_unit: null,
        calories_per_kg: 42.0,
        unit_of_measure: 'kg',
        image_url: '/uploads/products/dairy/milk1.jpg'
      },
      
      // Beverages
      {
        product_id: 'BEV001',
        name: 'Premium Orange Juice',
        description: '100% pure orange juice',
        category_id: 'CAT004',
        price_per_unit: 4.99,
        price_per_kg: null,
        stock_quantity: 200,
        stock_weight_kg: null,
        calories_per_unit: 110,
        calories_per_kg: null,
        unit_of_measure: 'pieces',
        image_url: '/uploads/products/beverages/juice1.jpg'
      },
      
      // Snacks
      {
        product_id: 'SNACK001',
        name: 'Chocolate Chip Cookies',
        description: 'Delicious chocolate chip cookies',
        category_id: 'CAT005',
        price_per_unit: 2.99,
        price_per_kg: null,
        stock_quantity: 150,
        stock_weight_kg: null,
        calories_per_unit: 150,
        calories_per_kg: null,
        unit_of_measure: 'pieces',
        image_url: '/uploads/products/snacks/cookies1.jpg'
      }
    ];

    const createdProducts = [];
    for (const product of products) {
      const [created, exists] = await Product.findOrCreate({
        where: { product_id: product.product_id },
        defaults: {
          ...product,
          is_active: true
        }
      });
      
      if (created) {
        createdProducts.push(created);
      }
    }

    return createdProducts;
  }

  /**
   * Create sample users
   * @returns {Promise<Array>} Created users
   */
  static async createSampleUsers() {
    const users = [
      {
        user_id: 'CUST001',
        name: 'John Doe',
        email: 'john.doe@example.com',
        password: 'customer123',
        role: 'customer',
        phone: '+1234567890',
        address: '123 Main St, Anytown, USA'
      },
      {
        user_id: 'CUST002',
        name: 'Jane Smith',
        email: 'jane.smith@example.com',
        password: 'customer123',
        role: 'customer',
        phone: '+0987654321',
        address: '456 Oak Ave, Somewhere, USA'
      },
      {
        user_id: 'STAFF001',
        name: 'Mike Johnson',
        email: 'mike.johnson@retailerp.com',
        password: 'staff123',
        role: 'staff',
        phone: '+1122334455',
        address: '789 Business Rd, Commerce City, USA'
      }
    ];

    const createdUsers = [];
    for (const user of users) {
      const password_hash = await bcrypt.hash(user.password, 10);
      
      const [created, exists] = await User.findOrCreate({
        where: { user_id: user.user_id },
        defaults: {
          ...user,
          password_hash,
          is_active: true
        }
      });
      
      if (created) {
        createdUsers.push(created);
      }
    }

    return createdUsers;
  }

  /**
   * Create sample orders
   * @returns {Promise<Array>} Created orders
   */
  static async createSampleOrders() {
    const orders = [
      {
        user_id: 'CUST001',
        payment_method: 'card',
        notes: 'Customer pickup requested',
        type: 'retail',
        items: [
          {
            product_id: 'GROC001',
            weight_kg: 2.5,
            quantity: null
          },
          {
            product_id: 'GROC003',
            quantity: 2,
            weight_kg: null
          },
          {
            product_id: 'BEV001',
            quantity: 3,
            weight_kg: null
          }
        ]
      },
      {
        user_id: 'CUST002',
        payment_method: 'cash',
        notes: 'Regular customer',
        type: 'retail',
        items: [
          {
            product_id: 'SNACK001',
            quantity: 5,
            weight_kg: null
          },
          {
            product_id: 'ELEC002',
            quantity: 1,
            weight_kg: null
          }
        ]
      },
      {
        user_id: 'STAFF001',
        payment_method: 'other',
        notes: 'Staff purchase - internal use',
        type: 'internal',
        items: [
          {
            product_id: 'ELEC001',
            quantity: 1,
            weight_kg: null
          }
        ]
      }
    ];

    const createdOrders = [];
    for (const orderData of orders) {
      // Calculate totals
      let totalAmount = 0;
      let totalCalories = 0;
      
      for (const item of orderData.items) {
        const product = await Product.findOne({
          where: { product_id: item.product_id }
        });
        
        if (product) {
          const unitPrice = product.unit_of_measure === 'kg' ? product.price_per_kg : product.price_per_unit;
          const itemTotal = product.unit_of_measure === 'kg' ? 
            unitPrice * item.weight_kg : 
            unitPrice * item.quantity;
          
          const itemCalories = product.unit_of_measure === 'kg' ? 
            product.calories_per_kg * item.weight_kg : 
            product.calories_per_unit * item.quantity;
          
          totalAmount += itemTotal;
          totalCalories += itemCalories;
        }
      }

      const [created] = await Order.findOrCreate({
        where: { 
          order_number: await this.generateOrderNumber() 
        },
        defaults: {
          ...orderData,
          total_amount: totalAmount,
          total_calories: totalCalories,
          status: 'completed'
        }
      });

      if (created) {
        // Create order items
        for (const item of orderData.items) {
          const product = await Product.findOne({
            where: { product_id: item.product_id }
          });
          
          if (product) {
            const unitPrice = product.unit_of_measure === 'kg' ? product.price_per_kg : product.price_per_unit;
            const itemTotal = product.unit_of_measure === 'kg' ? 
              unitPrice * item.weight_kg : 
              unitPrice * item.quantity;
            
            const itemCalories = product.unit_of_measure === 'kg' ? 
              product.calories_per_kg * item.weight_kg : 
              product.calories_per_unit * item.quantity;
            
            await OrderItem.create({
              order_id: created.id,
              product_id: product.id,
              quantity: item.quantity || 1,
              weight_kg: item.weight_kg || 0,
              unit_price: unitPrice,
              total_price: itemTotal,
              calories_total: itemCalories
            });

            // Update stock
            if (product.unit_of_measure === 'kg') {
              product.stock_weight_kg -= item.weight_kg;
            } else {
              product.stock_quantity -= item.quantity;
            }
            await product.save();
          }
        }

        createdOrders.push(created);
      }
    }

    return createdOrders;
  }

  /**
   * Create sample user analytics
   * @returns {Promise<Array>} Created analytics
   */
  static async createSampleAnalytics() {
    const analytics = [
      // Customer 1 analytics
      {
        user_id: 'CUST001',
        product_id: 'GROC001',
        purchase_count: 3,
        total_quantity: null,
        total_weight_kg: 15.0,
        total_spent: 37.47,
        total_calories: 780.0
      },
      {
        user_id: 'CUST001',
        product_id: 'GROC003',
        purchase_count: 2,
        total_quantity: 6,
        total_weight_kg: null,
        total_spent: 7.98,
        total_calories: 530.0
      },
      {
        user_id: 'CUST001',
        product_id: 'BEV001',
        purchase_count: 5,
        total_quantity: 15,
        total_weight_kg: null,
        total_spent: 24.95,
        total_calories: 550.0
      },
      
      // Customer 2 analytics
      {
        user_id: 'CUST002',
        product_id: 'SNACK001',
        purchase_count: 2,
        total_quantity: 10,
        total_weight_kg: null,
        total_spent: 5.98,
        total_calories: 300.0
      },
      {
        user_id: 'CUST002',
        product_id: 'ELEC002',
        purchase_count: 1,
        total_quantity: 1,
        total_weight_kg: null,
        total_spent: 1499.99,
        total_calories: 0
      }
    ];

    const createdAnalytics = [];
    for (const analytic of analytics) {
      const [created] = await UserAnalytics.findOrCreate({
        where: { 
          user_id: analytic.user_id,
          product_id: analytic.product_id
        },
        defaults: {
          ...analytic,
          first_purchase_date: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
          last_purchase_date: new Date()
        }
      });
      
      if (created) {
        createdAnalytics.push(created);
      }
    }

    return createdAnalytics;
  }

  /**
   * Generate unique order number
   * @returns {Promise<string>} Generated order number
   */
  static async generateOrderNumber() {
    const timestamp = Date.now().toString();
    const random = Math.floor(Math.random() * 10000).toString().padStart(4, '0');
    return `ORD${timestamp}${random}`;
  }

  /**
   * Clear all sample data
   * @returns {Promise<Object>} Deletion result
   */
  static async clearAllSampleData() {
    try {
      console.log('🗑️ Clearing all sample data...');
      
      await OrderItem.destroy({ where: {}, force: true });
      await Order.destroy({ where: {}, force: true });
      await UserAnalytics.destroy({ where: {}, force: true });
      await User.destroy({ where: { user_id: { [require('sequelize').Op.ne]: 'ADMIN001' } }, force: true });
      await Product.destroy({ where: {}, force: true });
      await Category.destroy({ where: {}, force: true });

      console.log('✅ Sample data cleared successfully');
      return {
        success: true,
        message: 'All sample data cleared successfully'
      };
    } catch (error) {
      throw new Error(`Failed to clear sample data: ${error.message}`);
    }
  }
}

module.exports = SampleDataService;
