const express = require('express');
const ProductService = require('../services/productService');
const router = express.Router();

/**
 * Enhanced Product Routes - Integrates ProductService
 * Handles product and cart logic with clean separation of concerns
 */

// Calculate subtotal for a product
router.post('/calculate-subtotal', async (req, res) => {
  try {
    const { product_id, weight_kg, quantity } = req.body;
    
    if (!product_id) {
      return res.status(400).json({ error: 'Product ID is required' });
    }

    const result = await ProductService.calculateSubtotal(
      parseInt(product_id),
      parseFloat(weight_kg) || 0,
      parseInt(quantity) || 1
    );

    res.json({
      success: true,
      data: result
    });
  } catch (error) {
    console.error('Calculate subtotal error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Add item to cart
router.post('/add-to-cart', async (req, res) => {
  try {
    const { user_id, product_id, weight_kg, quantity, order_id } = req.body;
    
    if (!user_id || !product_id) {
      return res.status(400).json({ error: 'User ID and Product ID are required' });
    }

    const result = await ProductService.addToCart(
      user_id,
      parseInt(product_id),
      parseFloat(weight_kg) || 0,
      parseInt(quantity) || 1,
      order_id ? parseInt(order_id) : null
    );

    res.json({
      success: true,
      data: result
    });
  } catch (error) {
    console.error('Add to cart error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Get available products with stock information
router.get('/available', async (req, res) => {
  try {
    const { category_id, search } = req.query;
    const filters = {};
    
    if (category_id) filters.category_id = category_id;
    if (search) {
      filters.name = {
        [require('sequelize').Op.like]: `%${search}%`
      };
    }

    const products = await ProductService.getAvailableProducts(filters);
    
    res.json({
      success: true,
      data: products
    });
  } catch (error) {
    console.error('Get available products error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Update product stock (internal use)
router.post('/update-stock/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { weight_kg, quantity } = req.body;
    
    const result = await ProductService.updateStock(
      parseInt(id),
      parseFloat(weight_kg) || 0,
      parseInt(quantity) || 1
    );

    res.json({
      success: true,
      data: result
    });
  } catch (error) {
    console.error('Update stock error:', error);
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
