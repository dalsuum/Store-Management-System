const { Product, OrderItem } = require('../models');

/**
 * Product Service - Handles product and cart logic
 * Separates business logic from database operations
 */
class ProductService {
  /**
   * Calculate subtotal for a product based on weight or quantity
   * @param {number} productId - Product ID
   * @param {number} weightKg - Weight in kg (for weighted items)
   * @param {number} quantity - Quantity (for unit items)
   * @returns {Promise<Object>} Calculated price and calories
   */
  static async calculateSubtotal(productId, weightKg = 0, quantity = 1) {
    try {
      const product = await Product.findByPk(productId);
      
      if (!product) {
        throw new Error('Product not found');
      }

      let totalPrice, totalCalories;

      if (product.unit_of_measure === 'kg' && weightKg > 0) {
        // Weighted item calculation
        totalPrice = product.price_per_kg * weightKg;
        totalCalories = product.calories_per_kg * weightKg;
      } else {
        // Unit item calculation
        totalPrice = product.price_per_unit * quantity;
        totalCalories = product.calories_per_unit * quantity;
      }

      return {
        product_id: productId,
        product_name: product.name,
        unit_of_measure: product.unit_of_measure,
        price_per_unit: product.price_per_unit,
        price_per_kg: product.price_per_kg,
        calories_per_unit: product.calories_per_unit,
        calories_per_kg: product.calories_per_kg,
        quantity,
        weight_kg: weightKg,
        total_price: parseFloat(totalPrice.toFixed(2)),
        total_calories: parseFloat(totalCalories.toFixed(2))
      };
    } catch (error) {
      throw new Error(`Failed to calculate subtotal: ${error.message}`);
    }
  }

  /**
   * Add item to cart (creates order item record)
   * @param {number} userId - User ID
   * @param {number} productId - Product ID
   * @param {number} weightKg - Weight in kg
   * @param {number} quantity - Quantity
   * @param {number} orderId - Order ID (if exists)
   * @returns {Promise<Object>} Created order item
   */
  static async addToCart(userId, productId, weightKg = 0, quantity = 1, orderId = null) {
    try {
      // Get product and calculate pricing
      const pricing = await this.calculateSubtotal(productId, weightKg, quantity);
      
      // Check stock availability
      const product = await Product.findByPk(productId);
      if (!product.is_active) {
        throw new Error('Product is not available');
      }

      if (product.unit_of_measure === 'kg' && product.stock_weight_kg < weightKg) {
        throw new Error(`Insufficient stock. Available: ${product.stock_weight_kg}kg`);
      }

      if (product.unit_of_measure !== 'kg' && product.stock_quantity < quantity) {
        throw new Error(`Insufficient stock. Available: ${product.stock_quantity} units`);
      }

      // Create order item
      const orderItem = await OrderItem.create({
        order_id: orderId,
        product_id: productId,
        quantity,
        weight_kg: weightKg,
        unit_price: pricing.unit_of_measure === 'kg' ? pricing.price_per_kg : pricing.price_per_unit,
        total_price: pricing.total_price,
        calories_total: pricing.total_calories
      });

      return {
        success: true,
        order_item: orderItem,
        pricing
      };
    } catch (error) {
      throw new Error(`Failed to add to cart: ${error.message}`);
    }
  }

  /**
   * Get available products with stock information
   * @param {Object} filters - Filter options
   * @returns {Promise<Array>} List of products
   */
  static async getAvailableProducts(filters = {}) {
    try {
      const whereClause = {
        is_active: true,
        ...filters
      };

      const products = await Product.findAll({
        where: whereClause,
        include: [{
          association: 'Category',
          attributes: ['category_id', 'name']
        }],
        order: [['name', 'ASC']]
      });

      return products.map(product => ({
        id: product.id,
        product_id: product.product_id,
        name: product.name,
        description: product.description,
        category: product.Category,
        price_per_unit: product.price_per_unit,
        price_per_kg: product.price_per_kg,
        stock_quantity: product.stock_quantity,
        stock_weight_kg: product.stock_weight_kg,
        calories_per_unit: product.calories_per_unit,
        calories_per_kg: product.calories_per_kg,
        unit_of_measure: product.unit_of_measure,
        image_url: product.image_url,
        is_available: product.stock_quantity > 0 || product.stock_weight_kg > 0
      }));
    } catch (error) {
      throw new Error(`Failed to get products: ${error.message}`);
    }
  }

  /**
   * Update product stock after order
   * @param {number} productId - Product ID
   * @param {number} weightKg - Weight to deduct
   * @param {number} quantity - Quantity to deduct
   * @returns {Promise<Object>} Updated product
   */
  static async updateStock(productId, weightKg = 0, quantity = 1) {
    try {
      const product = await Product.findByPk(productId);
      
      if (!product) {
        throw new Error('Product not found');
      }

      // Update stock based on unit of measure
      if (product.unit_of_measure === 'kg') {
        product.stock_weight_kg -= weightKg;
      } else {
        product.stock_quantity -= quantity;
      }

      await product.save();
      return product;
    } catch (error) {
      throw new Error(`Failed to update stock: ${error.message}`);
    }
  }
}

module.exports = ProductService;
