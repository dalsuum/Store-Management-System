const express = require('express');
const OrderCRUDService = require('../services/orderCRUDService');
const router = express.Router();

/**
 * Order CRUD Routes - Complete order management
 * ERP standard functionality with order lifecycle management
 */

// Create new order
router.post('/', async (req, res) => {
  try {
    const result = await OrderCRUDService.createOrder(req.body);
    
    res.status(201).json({
      success: true,
      data: result.data,
      message: result.message
    });
  } catch (error) {
    console.error('Create order error:', error);
    res.status(400).json({ error: error.message });
  }
});

// Get all orders with filtering and pagination
router.get('/', async (req, res) => {
  try {
    const result = await OrderCRUDService.getAllOrders(req.query);
    
    res.json({
      success: true,
      data: result.data,
      pagination: result.pagination
    });
  } catch (error) {
    console.error('Get orders error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Get order by ID
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const result = await OrderCRUDService.getOrderById(parseInt(id));
    
    res.json({
      success: true,
      data: result.data
    });
  } catch (error) {
    console.error('Get order error:', error);
    res.status(404).json({ error: error.message });
  }
});

// Update order status
router.put('/:id/status', async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;
    const result = await OrderCRUDService.updateOrderStatus(parseInt(id), status);
    
    res.json({
      success: true,
      data: result.data,
      message: result.message
    });
  } catch (error) {
    console.error('Update order status error:', error);
    res.status(400).json({ error: error.message });
  }
});

// Complete order
router.put('/:id/complete', async (req, res) => {
  try {
    const { id } = req.params;
    const result = await OrderCRUDService.completeOrder(parseInt(id));
    
    res.json({
      success: true,
      data: result.data,
      message: result.message
    });
  } catch (error) {
    console.error('Complete order error:', error);
    res.status(400).json({ error: error.message });
  }
});

// Cancel order
router.put('/:id/cancel', async (req, res) => {
  try {
    const { id } = req.params;
    const { reason } = req.body;
    const result = await OrderCRUDService.cancelOrder(parseInt(id), reason);
    
    res.json({
      success: true,
      data: result.data,
      message: result.message
    });
  } catch (error) {
    console.error('Cancel order error:', error);
    res.status(400).json({ error: error.message });
  }
});

// Get orders by user
router.get('/user/:userId', async (req, res) => {
  try {
    const { userId } = req.params;
    const result = await OrderCRUDService.getOrdersByUser(userId, req.query);
    
    res.json({
      success: true,
      data: result.data,
      pagination: result.pagination
    });
  } catch (error) {
    console.error('Get user orders error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Get order statistics
router.get('/stats', async (req, res) => {
  try {
    const result = await OrderCRUDService.getOrderStats();
    
    res.json({
      success: true,
      data: result.data
    });
  } catch (error) {
    console.error('Get order stats error:', error);
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
