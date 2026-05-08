const express = require('express');
const ProductCRUDService = require('../services/productCRUDService');
const router = express.Router();

/**
 * Product CRUD Routes - Complete product management
 * ERP standard functionality with inventory management
 */

// Create new product
router.post('/', async (req, res) => {
  try {
    const result = await ProductCRUDService.createProduct(req.body);
    
    res.status(201).json({
      success: true,
      data: result.data,
      message: result.message
    });
  } catch (error) {
    console.error('Create product error:', error);
    res.status(400).json({ error: error.message });
  }
});

// Get all products with filtering and pagination
router.get('/', async (req, res) => {
  try {
    const result = await ProductCRUDService.getAllProducts(req.query);
    
    res.json({
      success: true,
      data: result.data,
      pagination: result.pagination
    });
  } catch (error) {
    console.error('Get products error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Get product by ID
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const result = await ProductCRUDService.getProductById(parseInt(id));
    
    res.json({
      success: true,
      data: result.data
    });
  } catch (error) {
    console.error('Get product error:', error);
    res.status(404).json({ error: error.message });
  }
});

// Update product
router.put('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const result = await ProductCRUDService.updateProduct(parseInt(id), req.body);
    
    res.json({
      success: true,
      data: result.data,
      message: result.message
    });
  } catch (error) {
    console.error('Update product error:', error);
    res.status(400).json({ error: error.message });
  }
});

// Delete product (soft delete)
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const result = await ProductCRUDService.deleteProduct(parseInt(id));
    
    res.json({
      success: true,
      message: result.message
    });
  } catch (error) {
    console.error('Delete product error:', error);
    res.status(400).json({ error: error.message });
  }
});

// Restore deleted product
router.post('/:id/restore', async (req, res) => {
  try {
    const { id } = req.params;
    const result = await ProductCRUDService.restoreProduct(parseInt(id));
    
    res.json({
      success: true,
      data: result.data,
      message: result.message
    });
  } catch (error) {
    console.error('Restore product error:', error);
    res.status(400).json({ error: error.message });
  }
});

// Update product stock
router.put('/:id/stock', async (req, res) => {
  try {
    const { id } = req.params;
    const result = await ProductCRUDService.updateStock(parseInt(id), req.body);
    
    res.json({
      success: true,
      data: result.data,
      message: result.message
    });
  } catch (error) {
    console.error('Update stock error:', error);
    res.status(400).json({ error: error.message });
  }
});

// Get low stock products
router.get('/low-stock', async (req, res) => {
  try {
    const { threshold = 5 } = req.query;
    const result = await ProductCRUDService.getLowStockProducts(parseInt(threshold));
    
    res.json({
      success: true,
      data: result.data,
      count: result.count
    });
  } catch (error) {
    console.error('Get low stock error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Get product statistics
router.get('/stats', async (req, res) => {
  try {
    const result = await ProductCRUDService.getProductStats();
    
    res.json({
      success: true,
      data: result.data
    });
  } catch (error) {
    console.error('Get product stats error:', error);
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
