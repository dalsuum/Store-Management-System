const express = require('express');
const Joi = require('joi');
const { Op } = require('sequelize');
const { Order, OrderItem, Product, User, UserAnalytics, SystemConfig } = require('../models');
const { authenticateToken, authorizeRole, authorizePermission } = require('../middleware/auth');

const router = express.Router();

// Validation schemas
const orderSchema = Joi.object({
  items: Joi.array().items(
    Joi.object({
      product_id: Joi.number().integer().positive().required(),
      quantity: Joi.number().min(0).default(0),
      weight_kg: Joi.number().min(0).default(0)
    })
  ).min(1).required(),
  payment_method: Joi.string().optional(),
  notes: Joi.string().optional()
});

const guestOrderSchema = Joi.object({
  guest_name: Joi.string().min(1).max(50).trim().required(),
  items: Joi.array().items(
    Joi.object({
      product_id: Joi.number().integer().positive().required(),
      quantity: Joi.number().min(0).default(0),
      weight_kg: Joi.number().min(0).default(0)
    })
  ).min(1).required(),
  payment_method: Joi.string().optional(),
  notes: Joi.string().optional()
});

// Create order
router.post('/', authenticateToken, async (req, res) => {
  const transaction = await Order.sequelize.transaction();
  
  try {
    const { error } = orderSchema.validate(req.body);
    if (error) {
      await transaction.rollback();
      return res.status(400).json({ error: error.details[0].message });
    }

    const { items, payment_method, notes } = req.body;
    let total_amount = 0;
    let total_calories = 0;
    const order_items = [];

    // Validate each item and calculate totals
    for (const item of items) {
      const product = await Product.findByPk(item.product_id, { transaction });
      
      if (!product || !product.is_active) {
        await transaction.rollback();
        return res.status(400).json({ error: `Product ${item.product_id} not found or inactive` });
      }

      // Validate quantity/weight based on pricing type
      if (product.pricing_type === 'per_kg' && (!item.weight_kg || item.weight_kg <= 0)) {
        await transaction.rollback();
        return res.status(400).json({ error: `Weight is required for product ${product.name}` });
      }

      if (product.pricing_type === 'per_unit' && (!item.quantity || item.quantity <= 0)) {
        await transaction.rollback();
        return res.status(400).json({ error: `Quantity is required for product ${product.name}` });
      }

      // Check stock availability
      if (!product.checkStock(item.quantity || 0, item.weight_kg || 0)) {
        await transaction.rollback();
        return res.status(400).json({ error: `Insufficient stock for product ${product.name}` });
      }

      const price = product.calculatePrice(item.quantity || 0, item.weight_kg || 0);
      const calories = product.calculateCalories(item.quantity || 0, item.weight_kg || 0);
      
      total_amount += price;
      total_calories += calories;

      order_items.push({
        product_id: item.product_id,
        quantity: item.quantity || 0,
        weight_kg: item.weight_kg || 0,
        unit_price: product.pricing_type === 'per_kg' ? product.price_per_kg : product.price_per_unit,
        total_price: price,
        calories
      });
    }

    // Create order
    const order = await Order.create({
      user_id: req.user.id,
      total_amount,
      total_calories,
      payment_method,
      notes,
      status: 'completed'
    }, { transaction });

    // Create order items
    for (const item of order_items) {
      item.order_id = order.id;
      await OrderItem.create(item, { transaction });

      // Update product stock
      const product = await Product.findByPk(item.product_id, { transaction });
      if (product.pricing_type === 'per_kg') {
        product.stock_weight -= item.weight_kg;
      } else {
        product.stock_quantity -= item.quantity;
      }
      await product.save({ transaction });

      // Update user analytics
      const [analytics, created] = await UserAnalytics.findOrCreate({
        where: {
          user_id: req.user.id,
          product_id: item.product_id
        },
        defaults: {
          purchase_count: 1,
          total_quantity: item.quantity || 0,
          total_weight_kg: item.weight_kg || 0,
          total_spent: item.total_price,
          total_calories: item.calories
        },
        transaction
      });

      if (!created) {
        await analytics.updatePurchase(
          item.quantity || 0,
          item.weight_kg || 0,
          item.total_price,
          item.calories
        );
      }
    }

    await transaction.commit();

    // Fetch complete order with items
    const completeOrder = await Order.findByPk(order.id, {
      include: [
        {
          model: OrderItem,
          include: [{ model: Product, attributes: ['id', 'name', 'sku'] }]
        },
        {
          model: User,
          attributes: ['id', 'user_id', 'name']
        }
      ]
    });

    res.status(201).json({
      message: 'Order created successfully',
      order: completeOrder
    });
  } catch (error) {
    await transaction.rollback();
    console.error('Create order error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get user orders
router.get('/my-orders', authenticateToken, async (req, res) => {
  try {
    const { page = 1, limit = 10, status } = req.query;
    const where = { user_id: req.user.id };
    
    if (status) where.status = status;

    const offset = (page - 1) * limit;

    const { count, rows: orders } = await Order.findAndCountAll({
      where,
      include: [
        {
          model: OrderItem,
          include: [{ model: Product, attributes: ['id', 'name', 'image_url'] }]
        }
      ],
      limit: parseInt(limit),
      offset: parseInt(offset),
      order: [['created_at', 'DESC']]
    });

    res.json({
      orders,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: count,
        pages: Math.ceil(count / limit)
      }
    });
  } catch (error) {
    console.error('Get user orders error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Create guest order (no auth required)
router.post('/guest', async (req, res) => {
  const transaction = await Order.sequelize.transaction();

  try {
    // Check admin-configured guest checkout mode
    const guestCheckoutMode = (await SystemConfig.getValue('guest_checkout_mode')) || 'registered';
    if (guestCheckoutMode === 'login') {
      await transaction.rollback();
      return res.status(403).json({
        error: 'Guest checkout is disabled. Please log in to place an order.',
        redirect_to_login: true
      });
    }

    const { error } = guestOrderSchema.validate(req.body);
    if (error) {
      await transaction.rollback();
      return res.status(400).json({ error: error.details[0].message });
    }

    const { guest_name, items, payment_method, notes } = req.body;

    // Verify guest_name matches a registered user (by user_id or name)
    const registeredUser = await User.findOne({
      where: {
        [Op.or]: [
          { user_id: guest_name.trim() },
          { name: guest_name.trim() }
        ]
      },
      transaction
    });

    if (!registeredUser) {
      await transaction.rollback();
      return res.status(400).json({ error: 'Staff ID or name not registered. Please enter a valid name or staff ID.' });
    }

    let total_amount = 0;
    let total_calories = 0;
    const order_items = [];

    for (const item of items) {
      const product = await Product.findByPk(item.product_id, { transaction });

      if (!product || !product.is_active) {
        await transaction.rollback();
        return res.status(400).json({ error: `Product ${item.product_id} not found or inactive` });
      }

      if (product.pricing_type === 'per_kg' && (!item.weight_kg || item.weight_kg <= 0)) {
        await transaction.rollback();
        return res.status(400).json({ error: `Weight is required for product ${product.name}` });
      }

      if (product.pricing_type === 'per_unit' && (!item.quantity || item.quantity <= 0)) {
        await transaction.rollback();
        return res.status(400).json({ error: `Quantity is required for product ${product.name}` });
      }

      if (!product.checkStock(item.quantity || 0, item.weight_kg || 0)) {
        await transaction.rollback();
        return res.status(400).json({ error: `Insufficient stock for product ${product.name}` });
      }

      const price = product.calculatePrice(item.quantity || 0, item.weight_kg || 0);
      const calories = product.calculateCalories(item.quantity || 0, item.weight_kg || 0);

      total_amount += price;
      total_calories += calories;

      order_items.push({
        product_id: item.product_id,
        quantity: item.quantity || 0,
        weight_kg: item.weight_kg || 0,
        unit_price: product.pricing_type === 'per_kg' ? product.price_per_kg : product.price_per_unit,
        total_price: price,
        calories
      });
    }

    const order = await Order.create({
      user_id: null,
      guest_name: guest_name.trim(),
      total_amount,
      total_calories,
      payment_method,
      notes,
      status: 'completed'
    }, { transaction });

    for (const item of order_items) {
      item.order_id = order.id;
      await OrderItem.create(item, { transaction });

      const product = await Product.findByPk(item.product_id, { transaction });
      if (product.pricing_type === 'per_kg') {
        product.stock_weight -= item.weight_kg;
      } else {
        product.stock_quantity -= item.quantity;
      }
      await product.save({ transaction });
    }

    await transaction.commit();

    const completeOrder = await Order.findByPk(order.id, {
      include: [
        {
          model: OrderItem,
          include: [{ model: Product, attributes: ['id', 'name', 'sku'] }]
        }
      ]
    });

    res.status(201).json({
      message: 'Order created successfully',
      order: completeOrder
    });
  } catch (error) {
    await transaction.rollback();
    console.error('Create guest order error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get guest order by ID (no auth required — only returns orders with no user_id)
router.get('/guest/:id', async (req, res) => {
  try {
    const order = await Order.findOne({
      where: { id: req.params.id, user_id: null },
      include: [
        {
          model: OrderItem,
          include: [{ model: Product, attributes: ['id', 'name', 'sku', 'image_url'] }]
        }
      ]
    });

    if (!order) {
      return res.status(404).json({ error: 'Guest order not found' });
    }

    res.json({ order });
  } catch (error) {
    console.error('Get guest order error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get order by ID
router.get('/:id', authenticateToken, async (req, res) => {
  try {
    const order = await Order.findByPk(req.params.id, {
      include: [
        {
          model: OrderItem,
          include: [{ model: Product, attributes: ['id', 'name', 'sku', 'image_url'] }]
        },
        {
          model: User,
          attributes: ['id', 'user_id', 'name', 'email']
        }
      ]
    });

    if (!order) {
      return res.status(404).json({ error: 'Order not found' });
    }

    // Check if user owns the order or is admin/staff
    if (order.user_id !== req.user.id && !['admin', 'staff'].includes(req.user.role)) {
      return res.status(403).json({ error: 'Access denied' });
    }

    res.json({ order });
  } catch (error) {
    console.error('Get order error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get all orders (requires orders.read permission)
router.get('/', authenticateToken, authorizePermission('orders', 'read'), async (req, res) => {
  try {
    const { page = 1, limit = 20, status, user_id, start_date, end_date } = req.query;
    
    const where = {};
    if (status) where.status = status;
    if (user_id) where.user_id = user_id;
    if (start_date && end_date) {
      where.created_at = {
        [Op.between]: [new Date(start_date), new Date(end_date)]
      };
    }

    const offset = (page - 1) * limit;

    const { count, rows: orders } = await Order.findAndCountAll({
      where,
      include: [
        {
          model: User,
          attributes: ['id', 'user_id', 'name', 'email']
        }
      ],
      limit: parseInt(limit),
      offset: parseInt(offset),
      order: [['created_at', 'DESC']]
    });

    res.json({
      orders,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: count,
        pages: Math.ceil(count / limit)
      }
    });
  } catch (error) {
    console.error('Get orders error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Delete order (requires orders.delete permission)
router.delete('/:id', authenticateToken, authorizePermission('orders', 'delete'), async (req, res) => {
  try {
    const order = await Order.findByPk(req.params.id);
    if (!order) {
      return res.status(404).json({ error: 'Order not found' });
    }

    await OrderItem.destroy({ where: { order_id: order.id } });
    await order.destroy();

    res.json({ message: 'Order deleted successfully' });
  } catch (error) {
    console.error('Delete order error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update order status (requires orders.write permission)
router.patch('/:id/status', authenticateToken, authorizePermission('orders', 'write'), async (req, res) => {
  try {
    const { status } = req.body;
    
    if (!['pending', 'completed', 'cancelled'].includes(status)) {
      return res.status(400).json({ error: 'Invalid status' });
    }

    const order = await Order.findByPk(req.params.id);
    if (!order) {
      return res.status(404).json({ error: 'Order not found' });
    }

    await order.update({ status });

    if (status === 'completed') {
      await order.complete();
    } else if (status === 'cancelled') {
      await order.cancel();
    }

    res.json({
      message: 'Order status updated successfully',
      order
    });
  } catch (error) {
    console.error('Update order status error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
