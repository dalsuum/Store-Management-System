const { Order, OrderItem, Product, User, UserAnalytics } = require('../models');
const { sequelize } = require('../models');
const { Op } = require('sequelize');

/**
 * Order CRUD Service - Complete order management
 * ERP standard functionality with order lifecycle management
 */
class OrderCRUDService {
  /**
   * Create new order
   * @param {Object} orderData - Order information
   * @returns {Promise<Object>} Created order
   */
  static async createOrder(orderData) {
    const transaction = await sequelize.transaction();
    
    try {
      const { user_id, items, payment_method, notes = '', order_type = 'retail' } = orderData;
      
      if (!user_id || !items || items.length === 0) {
        throw new Error('User ID and order items are required');
      }

      // Validate items and calculate totals
      let totalAmount = 0;
      let totalCalories = 0;
      const orderItems = [];

      for (const item of items) {
        const product = await Product.findByPk(item.product_id);
        
        if (!product) {
          throw new Error(`Product ${item.product_id} not found`);
        }

        if (!product.is_active) {
          throw new Error(`Product ${item.product_id} is not available`);
        }

        // Validate stock
        if (product.unit_of_measure === 'kg') {
          if (!item.weight_kg || item.weight_kg <= 0) {
            throw new Error(`Weight is required for ${product.name}`);
          }
          if (product.stock_weight_kg < item.weight_kg) {
            throw new Error(`Insufficient stock for ${product.name}. Available: ${product.stock_weight_kg}kg`);
          }
        } else {
          if (!item.quantity || item.quantity <= 0) {
            throw new Error(`Quantity is required for ${product.name}`);
          }
          if (product.stock_quantity < item.quantity) {
            throw new Error(`Insufficient stock for ${product.name}. Available: ${product.stock_quantity}`);
          }
        }

        // Calculate item totals
        const unitPrice = product.unit_of_measure === 'kg' ? product.price_per_kg : product.price_per_unit;
        const itemTotal = product.unit_of_measure === 'kg' ? 
          unitPrice * item.weight_kg : 
          unitPrice * item.quantity;
        
        const itemCalories = product.unit_of_measure === 'kg' ? 
          product.calories_per_kg * item.weight_kg : 
          product.calories_per_unit * item.quantity;

        totalAmount += itemTotal;
        totalCalories += itemCalories;

        // Create order item
        const orderItem = await OrderItem.create({
          product_id: item.product_id,
          quantity: item.quantity || 1,
          weight_kg: item.weight_kg || 0,
          unit_price: unitPrice,
          total_price: itemTotal,
          calories_total: itemCalories
        }, { transaction });

        orderItems.push(orderItem);

        // Update stock
        if (product.unit_of_measure === 'kg') {
          product.stock_weight_kg -= item.weight_kg;
        } else {
          product.stock_quantity -= item.quantity;
        }
        await product.save({ transaction });
      }

      // Generate order number
      const orderNumber = await this.generateOrderNumber();

      // Create order
      const order = await Order.create({
        order_number: orderNumber,
        user_id,
        total_amount: totalAmount,
        total_calories: totalCalories,
        status: 'pending',
        payment_method: payment_method,
        notes,
        type: order_type
      }, { transaction });

      // Update order items with order ID
      for (const item of orderItems) {
        item.order_id = order.id;
        await item.save({ transaction });
      }

      await transaction.commit();

      return {
        success: true,
        data: {
          order,
          items: orderItems,
          summary: {
            total_amount: totalAmount,
            total_calories: totalCalories,
            item_count: items.length
          }
        },
        message: 'Order created successfully'
      };
    } catch (error) {
      await transaction.rollback();
      throw new Error(`Failed to create order: ${error.message}`);
    }
  }

  /**
   * Get all orders with filtering and pagination
   * @param {Object} filters - Filter options
   * @returns {Promise<Object>} Orders list with pagination
   */
  static async getAllOrders(filters = {}) {
    try {
      const {
        page = 1,
        limit = 20,
        user_id = null,
        status = null,
        start_date = null,
        end_date = null,
        sort_by = 'created_at',
        sort_order = 'DESC',
        search = ''
      } = filters;

      const whereClause = {};
      
      // User filter
      if (user_id) {
        whereClause.user_id = user_id;
      }

      // Status filter
      if (status) {
        whereClause.status = status;
      }

      // Date range filter
      if (start_date || end_date) {
        whereClause.created_at = {};
        if (start_date) {
          whereClause.created_at[Op.gte] = start_date;
        }
        if (end_date) {
          whereClause.created_at[Op.lte] = end_date;
        }
      }

      // Search filter
      if (search) {
        whereClause[Op.or] = [
          { order_number: { [Op.like]: `%${search}%` } },
          { user_id: { [Op.like]: `%${search}%` } }
        ];
      }

      const offset = (page - 1) * limit;

      const { count, rows } = await Order.findAndCountAll({
        where: whereClause,
        include: [
          {
            model: User,
            attributes: ['user_id', 'name', 'email']
          },
          {
            model: OrderItem,
            include: [{
              model: Product,
              attributes: ['product_id', 'name', 'image_url', 'unit_of_measure']
            }]
          }
        ],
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
      throw new Error(`Failed to get orders: ${error.message}`);
    }
  }

  /**
   * Get order by ID
   * @param {number} orderId - Order ID
   * @returns {Promise<Object>} Order details
   */
  static async getOrderById(orderId) {
    try {
      const order = await Order.findByPk(orderId, {
        include: [
          {
            model: User,
            attributes: ['user_id', 'name', 'email', 'phone']
          },
          {
            model: OrderItem,
            include: [{
              model: Product,
              attributes: ['product_id', 'name', 'image_url', 'unit_of_measure', 'calories_per_unit', 'calories_per_kg']
            }]
          }
        ]
      });

      if (!order) {
        throw new Error('Order not found');
      }

      return {
        success: true,
        data: order
      };
    } catch (error) {
      throw new Error(`Failed to get order: ${error.message}`);
    }
  }

  /**
   * Update order status
   * @param {number} orderId - Order ID
   * @param {string} status - New status
   * @returns {Promise<Object>} Updated order
   */
  static async updateOrderStatus(orderId, status) {
    try {
      const order = await Order.findByPk(orderId);
      
      if (!order) {
        throw new Error('Order not found');
      }

      const validStatuses = ['pending', 'processing', 'completed', 'cancelled'];
      if (!validStatuses.includes(status)) {
        throw new Error(`Invalid order status: ${status}`);
      }

      await order.update({ status });

      return {
        success: true,
        data: order,
        message: `Order status updated to ${status}`
      };
    } catch (error) {
      throw new Error(`Failed to update order status: ${error.message}`);
    }
  }

  /**
   * Complete order
   * @param {number} orderId - Order ID
   * @returns {Promise<Object>} Completed order
   */
  static async completeOrder(orderId) {
    const transaction = await sequelize.transaction();
    
    try {
      const order = await Order.findByPk(orderId, { transaction });
      
      if (!order) {
        throw new Error('Order not found');
      }

      if (order.status !== 'pending' && order.status !== 'processing') {
        throw new Error('Order cannot be completed');
      }

      // Update order status
      await order.update({ 
        status: 'completed',
        updated_at: new Date()
      }, { transaction });

      // Update user analytics
      await UserAnalytics.updateUserAnalytics(order.user_id, orderId);

      await transaction.commit();

      return {
        success: true,
        data: order,
        message: 'Order completed successfully'
      };
    } catch (error) {
      await transaction.rollback();
      throw new Error(`Failed to complete order: ${error.message}`);
    }
  }

  /**
   * Cancel order
   * @param {number} orderId - Order ID
   * @param {string} reason - Cancellation reason
   * @returns {Promise<Object>} Cancelled order
   */
  static async cancelOrder(orderId, reason = '') {
    const transaction = await sequelize.transaction();
    
    try {
      const order = await Order.findByPk(orderId, { transaction });
      
      if (!order) {
        throw new Error('Order not found');
      }

      if (order.status === 'completed') {
        throw new Error('Completed order cannot be cancelled');
      }

      if (order.status === 'cancelled') {
        throw new Error('Order is already cancelled');
      }

      // Update order status
      await order.update({ 
        status: 'cancelled',
        notes: order.notes + (reason ? `\n\nCancellation reason: ${reason}` : '')
      }, { transaction });

      // Restore stock for cancelled orders
      const orderItems = await OrderItem.findAll({
        where: { order_id: orderId },
        include: [{ model: Product }],
        transaction
      });

      for (const item of orderItems) {
        const product = item.Product;
        
        if (product.unit_of_measure === 'kg') {
          product.stock_weight_kg += item.weight_kg;
        } else {
          product.stock_quantity += item.quantity;
        }
        
        await product.save({ transaction });
      }

      await transaction.commit();

      return {
        success: true,
        data: order,
        message: 'Order cancelled successfully'
      };
    } catch (error) {
      await transaction.rollback();
      throw new Error(`Failed to cancel order: ${error.message}`);
    }
  }

  /**
   * Get order statistics
   * @returns {Promise<Object>} Order statistics
   */
  static async getOrderStats() {
    try {
      const [stats] = await sequelize.query(`
        SELECT 
          COUNT(*) as total_orders,
          COUNT(CASE WHEN status = 'pending' THEN 1 END) as pending_orders,
          COUNT(CASE WHEN status = 'processing' THEN 1 END) as processing_orders,
          COUNT(CASE WHEN status = 'completed' THEN 1 END) as completed_orders,
          COUNT(CASE WHEN status = 'cancelled' THEN 1 END) as cancelled_orders,
          SUM(total_amount) as total_revenue,
          AVG(total_amount) as avg_order_value,
          SUM(total_calories) as total_calories,
          AVG(total_calories) as avg_calories_per_order
        FROM orders
        WHERE created_at >= DATE_SUB(NOW(), INTERVAL 30 DAY)
      `);

      return {
        success: true,
        data: {
          total_orders: stats[0].total_orders,
          pending_orders: stats[0].pending_orders,
          processing_orders: stats[0].processing_orders,
          completed_orders: stats[0].completed_orders,
          cancelled_orders: stats[0].cancelled_orders,
          total_revenue: parseFloat(stats[0].total_revenue || 0).toFixed(2),
          avg_order_value: parseFloat(stats[0].avg_order_value || 0).toFixed(2),
          total_calories: parseFloat(stats[0].total_calories || 0).toFixed(2),
          avg_calories_per_order: parseFloat(stats[0].avg_calories_per_order || 0).toFixed(2)
        }
      };
    } catch (error) {
      throw new Error(`Failed to get order stats: ${error.message}`);
    }
  }

  /**
   * Generate unique order number
   * @returns {Promise<string>} Generated order number
   */
  static async generateOrderNumber() {
    try {
      const timestamp = Date.now().toString();
      const random = Math.floor(Math.random() * 10000).toString().padStart(4, '0');
      return `ORD${timestamp}${random}`;
    } catch (error) {
      return `ORD${Date.now()}${Math.floor(Math.random() * 10000)}`;
    }
  }

  /**
   * Get orders by user
   * @param {number} userId - User ID
   * @param {Object} filters - Filter options
   * @returns {Promise<Object>} User orders
   */
  static async getOrdersByUser(userId, filters = {}) {
    try {
      const { page = 1, limit = 20, status = null } = filters;
      
      const whereClause = { user_id: userId };
      
      if (status) {
        whereClause.status = status;
      }

      const offset = (page - 1) * limit;

      const { count, rows } = await Order.findAndCountAll({
        where: whereClause,
        include: [{
          model: OrderItem,
          include: [{
            model: Product,
            attributes: ['product_id', 'name', 'image_url', 'unit_of_measure']
          }]
        }],
        order: [['created_at', 'DESC']],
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
      throw new Error(`Failed to get user orders: ${error.message}`);
    }
  }
}

module.exports = OrderCRUDService;
