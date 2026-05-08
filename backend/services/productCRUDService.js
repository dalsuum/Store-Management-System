const { Product, Category, OrderItem } = require('../models');
const { sequelize } = require('../models');
const { Op } = require('sequelize');

/**
 * Product CRUD Service - Complete product management with inventory
 * ERP standard functionality with stock management
 */
class ProductCRUDService {
  /**
   * Create new product
   * @param {Object} productData - Product information
   * @returns {Promise<Object>} Created product
   */
  static async createProduct(productData) {
    try {
      // Validate required fields
      const requiredFields = ['name', 'category_id', 'unit_of_measure'];
      const missingFields = requiredFields.filter(field => !productData[field]);
      
      if (missingFields.length > 0) {
        throw new Error(`Missing required fields: ${missingFields.join(', ')}`);
      }

      // Validate pricing
      if (productData.unit_of_measure === 'kg') {
        if (!productData.price_per_kg || productData.price_per_kg <= 0) {
          throw new Error('Price per kg is required for weighted items');
        }
        if (!productData.calories_per_kg && productData.calories_per_kg !== 0) {
          throw new Error('Calories per kg is required for weighted items');
        }
      } else {
        if (!productData.price_per_unit || productData.price_per_unit <= 0) {
          throw new Error('Price per unit is required for unit items');
        }
        if (!productData.calories_per_unit && productData.calories_per_unit !== 0) {
          throw new Error('Calories per unit is required for unit items');
        }
      }

      // Generate unique product ID
      const product_id = await this.generateProductId(productData.category_id);

      // Create product
      const product = await Product.create({
        product_id,
        name: productData.name,
        description: productData.description || '',
        category_id: productData.category_id,
        price_per_unit: productData.price_per_unit || 0,
        price_per_kg: productData.price_per_kg || 0,
        stock_quantity: productData.stock_quantity || 0,
        stock_weight_kg: productData.stock_weight_kg || 0,
        calories_per_unit: productData.calories_per_unit || 0,
        calories_per_kg: productData.calories_per_kg || 0,
        unit_of_measure: productData.unit_of_measure,
        image_url: productData.image_url || '',
        is_active: productData.is_active !== false
      });

      return {
        success: true,
        data: product,
        message: 'Product created successfully'
      };
    } catch (error) {
      throw new Error(`Failed to create product: ${error.message}`);
    }
  }

  /**
   * Get all products with filtering and pagination
   * @param {Object} filters - Filter options
   * @returns {Promise<Object>} Products list with pagination
   */
  static async getAllProducts(filters = {}) {
    try {
      const {
        page = 1,
        limit = 20,
        search = '',
        category_id = null,
        status = null,
        sort_by = 'name',
        sort_order = 'ASC',
        min_price = null,
        max_price = null,
        in_stock = null
      } = filters;

      const whereClause = {};
      
      // Search filter
      if (search) {
        whereClause[Op.or] = [
          { name: { [Op.like]: `%${search}%` } },
          { description: { [Op.like]: `%${search}%` } },
          { product_id: { [Op.like]: `%${search}%` } }
        ];
      }

      // Category filter
      if (category_id) {
        whereClause.category_id = category_id;
      }

      // Status filter
      if (status !== null) {
        whereClause.is_active = status === 'active';
      }

      // Stock filter
      if (in_stock === true) {
        whereClause[Op.or] = [
          { stock_quantity: { [Op.gt]: 0 } },
          { stock_weight_kg: { [Op.gt]: 0 } }
        ];
      }

      // Price range filter
      if (min_price !== null || max_price !== null) {
        const priceCondition = {};
        if (min_price !== null) {
          priceCondition[Op.gte] = min_price;
        }
        if (max_price !== null) {
          priceCondition[Op.lte] = max_price;
        }
        
        // Use appropriate price field based on unit of measure
        whereClause[Op.or] = [
          { price_per_unit: priceCondition },
          { price_per_kg: priceCondition }
        ];
      }

      const offset = (page - 1) * limit;

      const { count, rows } = await Product.findAndCountAll({
        where: whereClause,
        include: [{
          model: Category,
          attributes: ['category_id', 'name', 'description']
        }],
        order: [[sort_by, sort_order.toUpperCase()]],
        limit,
        offset
      });

      return {
        success: true,
        data: rows,
        pagination: {
          current_page: page,
          total_pages: Math.ceil(count / limit),
          total_items: count,
          items_per_page: limit
        }
      };
    } catch (error) {
      throw new Error(`Failed to get products: ${error.message}`);
    }
  }

  /**
   * Get product by ID
   * @param {number} productId - Product ID
   * @returns {Promise<Object>} Product details
   */
  static async getProductById(productId) {
    try {
      const product = await Product.findByPk(productId, {
        include: [{
          model: Category,
          attributes: ['category_id', 'name', 'description']
        }]
      });

      if (!product) {
        throw new Error('Product not found');
      }

      return {
        success: true,
        data: product
      };
    } catch (error) {
      throw new Error(`Failed to get product: ${error.message}`);
    }
  }

  /**
   * Update product
   * @param {number} productId - Product ID
   * @param {Object} updateData - Product data to update
   * @returns {Promise<Object>} Updated product
   */
  static async updateProduct(productId, updateData) {
    try {
      const product = await Product.findByPk(productId);
      
      if (!product) {
        throw new Error('Product not found');
      }

      // Validate update data
      if (updateData.unit_of_measure === 'kg') {
        if (updateData.price_per_kg !== undefined && updateData.price_per_kg <= 0) {
          throw new Error('Price per kg must be greater than 0');
        }
      } else {
        if (updateData.price_per_unit !== undefined && updateData.price_per_unit <= 0) {
          throw new Error('Price per unit must be greater than 0');
        }
      }

      // Update product
      await product.update(updateData);

      return {
        success: true,
        data: product,
        message: 'Product updated successfully'
      };
    } catch (error) {
      throw new Error(`Failed to update product: ${error.message}`);
    }
  }

  /**
   * Delete product (soft delete)
   * @param {number} productId - Product ID
   * @returns {Promise<Object>} Deletion result
   */
  static async deleteProduct(productId) {
    try {
      const product = await Product.findByPk(productId);
      
      if (!product) {
        throw new Error('Product not found');
      }

      // Check if product is in any active orders
      const activeOrderItems = await OrderItem.findAll({
        where: {
          product_id: productId,
          '$Order.status$': ['pending', 'processing']
        }
      });

      if (activeOrderItems.length > 0) {
        throw new Error('Cannot delete product - it is in active orders');
      }

      // Soft delete
      await product.update({ is_active: false });

      return {
        success: true,
        message: 'Product deleted successfully'
      };
    } catch (error) {
      throw new Error(`Failed to delete product: ${error.message}`);
    }
  }

  /**
   * Restore deleted product
   * @param {number} productId - Product ID
   * @returns {Promise<Object>} Restore result
   */
  static async restoreProduct(productId) {
    try {
      const product = await Product.findByPk(productId);
      
      if (!product) {
        throw new Error('Product not found');
      }

      await product.update({ is_active: true });

      return {
        success: true,
        data: product,
        message: 'Product restored successfully'
      };
    } catch (error) {
      throw new Error(`Failed to restore product: ${error.message}`);
    }
  }

  /**
   * Update product stock
   * @param {number} productId - Product ID
   * @param {Object} stockData - Stock update data
   * @returns {Promise<Object>} Updated product
   */
  static async updateStock(productId, stockData) {
    try {
      const product = await Product.findByPk(productId);
      
      if (!product) {
        throw new Error('Product not found');
      }

      const { stock_quantity, stock_weight_kg, operation = 'set' } = stockData;

      // Validate stock data
      if (stock_quantity !== undefined && stock_quantity < 0) {
        throw new Error('Stock quantity cannot be negative');
      }
      if (stock_weight_kg !== undefined && stock_weight_kg < 0) {
        throw new Error('Stock weight cannot be negative');
      }

      // Update stock based on operation
      let updateFields = {};
      
      switch (operation) {
        case 'add':
          if (stock_quantity !== undefined) {
            updateFields.stock_quantity = product.stock_quantity + stock_quantity;
          }
          if (stock_weight_kg !== undefined) {
            updateFields.stock_weight_kg = product.stock_weight_kg + stock_weight_kg;
          }
          break;
        case 'subtract':
          if (stock_quantity !== undefined) {
            const newQuantity = product.stock_quantity - stock_quantity;
            if (newQuantity < 0) {
              throw new Error('Insufficient stock quantity');
            }
            updateFields.stock_quantity = newQuantity;
          }
          if (stock_weight_kg !== undefined) {
            const newWeight = product.stock_weight_kg - stock_weight_kg;
            if (newWeight < 0) {
              throw new Error('Insufficient stock weight');
            }
            updateFields.stock_weight_kg = newWeight;
          }
          break;
        case 'set':
        default:
          if (stock_quantity !== undefined) {
            updateFields.stock_quantity = stock_quantity;
          }
          if (stock_weight_kg !== undefined) {
            updateFields.stock_weight_kg = stock_weight_kg;
          }
          break;
      }

      await product.update(updateFields);

      return {
        success: true,
        data: product,
        message: 'Stock updated successfully'
      };
    } catch (error) {
      throw new Error(`Failed to update stock: ${error.message}`);
    }
  }

  /**
   * Get low stock products
   * @param {number} threshold - Stock threshold
   * @returns {Promise<Array>} Low stock products
   */
  static async getLowStockProducts(threshold = 5) {
    try {
      const products = await Product.findAll({
        where: {
          is_active: true,
          [Op.or]: [
            { stock_quantity: { [Op.lte]: threshold } },
            { stock_weight_kg: { [Op.lte]: threshold } }
          ]
        },
        include: [{
          model: Category,
          attributes: ['category_id', 'name']
        }],
        order: [['name', 'ASC']]
      });

      return {
        success: true,
        data: products,
        count: products.length
      };
    } catch (error) {
      throw new Error(`Failed to get low stock products: ${error.message}`);
    }
  }

  /**
   * Generate unique product ID
   * @param {string} categoryId - Category ID
   * @returns {Promise<string>} Generated product ID
   */
  static async generateProductId(categoryId) {
    try {
      const category = await Category.findByPk(categoryId);
      const prefix = category ? category.name.substring(0, 3).toUpperCase() : 'PRD';
      
      const timestamp = Date.now().toString().slice(-6);
      const random = Math.floor(Math.random() * 1000).toString().padStart(3, '0');
      
      return `${prefix}${timestamp}${random}`;
    } catch (error) {
      // Fallback to simple ID
      return `PRD${Date.now()}${Math.floor(Math.random() * 1000)}`;
    }
  }

  /**
   * Get product statistics
   * @returns {Promise<Object>} Product statistics
   */
  static async getProductStats() {
    try {
      const [stats] = await sequelize.query(`
        SELECT 
          COUNT(*) as total_products,
          COUNT(CASE WHEN is_active = true THEN 1 END) as active_products,
          COUNT(CASE WHEN is_active = false THEN 1 END) as inactive_products,
          COUNT(CASE WHEN unit_of_measure = 'kg' THEN 1 END) as weighted_products,
          COUNT(CASE WHEN unit_of_measure != 'kg' THEN 1 END) as unit_products,
          AVG(price_per_unit) as avg_price_per_unit,
          AVG(price_per_kg) as avg_price_per_kg,
          SUM(stock_quantity) as total_stock_units,
          SUM(stock_weight_kg) as total_stock_kg
        FROM products
      `);

      return {
        success: true,
        data: {
          total_products: stats[0].total_products,
          active_products: stats[0].active_products,
          inactive_products: stats[0].inactive_products,
          weighted_products: stats[0].weighted_products,
          unit_products: stats[0].unit_products,
          avg_price_per_unit: parseFloat(stats[0].avg_price_per_unit || 0).toFixed(2),
          avg_price_per_kg: parseFloat(stats[0].avg_price_per_kg || 0).toFixed(2),
          total_stock_units: stats[0].total_stock_units,
          total_stock_kg: parseFloat(stats[0].total_stock_kg || 0).toFixed(3)
        }
      };
    } catch (error) {
      throw new Error(`Failed to get product stats: ${error.message}`);
    }
  }
}

module.exports = ProductCRUDService;
