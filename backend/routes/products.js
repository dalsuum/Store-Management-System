const express = require('express');
const Joi = require('joi');
const multer = require('multer');
const path = require('path');
const { Product, Category } = require('../models');
const { authenticateToken, authorizeRole } = require('../middleware/auth');

const router = express.Router();

// File upload configuration
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, 'uploads/products/');
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, file.fieldname + '-' + uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({ 
  storage: storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
  fileFilter: (req, file, cb) => {
    const allowedTypes = /jpeg|jpg|png|gif/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);
    
    if (mimetype && extname) {
      return cb(null, true);
    } else {
      cb(new Error('Only image files are allowed'));
    }
  }
});

// Validation schemas
const productSchema = Joi.object({
  name: Joi.string().min(2).required(),
  description: Joi.string().optional().allow(''),
  category_id: Joi.alternatives().try(
    Joi.number().integer().positive(),
    Joi.string().pattern(/^\d+$/)
  ).required(),
  sku: Joi.string().optional().allow(''),
  barcode: Joi.string().optional().allow(''),
  pricing_type: Joi.string().valid('per_kg', 'per_unit').required(),
  price_per_kg: Joi.alternatives().try(
    Joi.number().min(0),
    Joi.string().pattern(/^\d+(\.\d+)?$/)
  ).when('pricing_type', {
    is: 'per_kg',
    then: Joi.required(),
    otherwise: Joi.optional()
  }),
  price_per_unit: Joi.alternatives().try(
    Joi.number().min(0),
    Joi.string().pattern(/^\d+(\.\d+)?$/)
  ).when('pricing_type', {
    is: 'per_unit',
    then: Joi.required(),
    otherwise: Joi.optional()
  }),
  stock_quantity: Joi.alternatives().try(
    Joi.number().min(0),
    Joi.string().pattern(/^\d+$/)
  ).default(0),
  stock_weight: Joi.alternatives().try(
    Joi.number().min(0),
    Joi.string().pattern(/^\d+(\.\d+)?$/)
  ).default(0),
  calories_per_100g: Joi.alternatives().try(
    Joi.number().min(0),
    Joi.string().pattern(/^\d+$/)
  ).default(0),
  calories_per_unit: Joi.alternatives().try(
    Joi.number().min(0),
    Joi.string().pattern(/^\d+$/)
  ).default(0),
  is_active: Joi.boolean().default(true)
});

// Get all products (public)
router.get('/', async (req, res) => {
  try {
    const { category_id, pricing_type, search, page = 1, limit = 20 } = req.query;
    
    const where = { is_active: true };
    
    if (category_id) where.category_id = category_id;
    if (pricing_type) where.pricing_type = pricing_type;
    if (search) {
      where.name = { $like: `%${search}%` };
    }

    const offset = (page - 1) * limit;

    const { count, rows: products } = await Product.findAndCountAll({
      where,
      include: [{ model: Category, attributes: ['id', 'name'] }],
      limit: parseInt(limit),
      offset: parseInt(offset),
      order: [['name', 'ASC']]
    });

    res.json({
      products,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: count,
        pages: Math.ceil(count / limit)
      }
    });
  } catch (error) {
    console.error('Get products error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get product by ID (public)
router.get('/:id', async (req, res) => {
  try {
    const product = await Product.findByPk(req.params.id, {
      include: [{ model: Category, attributes: ['id', 'name'] }]
    });

    if (!product || !product.is_active) {
      return res.status(404).json({ error: 'Product not found' });
    }

    res.json({ product });
  } catch (error) {
    console.error('Get product error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Create product (admin/staff only)
router.post('/', authenticateToken, authorizeRole('admin', 'staff'), upload.single('image'), async (req, res) => {
  try {
    // Convert string numbers to actual numbers for validation
    const processedBody = { ...req.body };
    const numericFields = ['category_id', 'price_per_kg', 'price_per_unit', 'stock_quantity', 'stock_weight', 'calories_per_100g', 'calories_per_unit'];
    
    numericFields.forEach(field => {
      if (processedBody[field] !== undefined && processedBody[field] !== '' && processedBody[field] !== null) {
        processedBody[field] = parseFloat(processedBody[field]);
      } else if (processedBody[field] === '') {
        // Handle empty strings as undefined for optional fields
        if (field !== 'category_id') {
          processedBody[field] = undefined;
        }
      }
    });

    const { error, value } = productSchema.validate(processedBody, { stripUnknown: true });
    if (error) {
      return res.status(400).json({ error: error.details[0].message });
    }

    const productData = { ...value };

    if (req.file) {
      productData.image_url = `/uploads/products/${req.file.filename}`;
    }

    const product = await Product.create(productData);

    res.status(201).json({
      message: 'Product created successfully',
      product
    });
  } catch (error) {
    console.error('Create product error:', error);
    if (error.name === 'SequelizeUniqueConstraintError') {
      const field = error.errors?.[0]?.path || 'field';
      const value = error.errors?.[0]?.value || '';
      return res.status(400).json({ error: `A product with this ${field} (${value}) already exists. Please use a different value.` });
    }
    if (error.name === 'SequelizeValidationError') {
      return res.status(400).json({ error: error.errors.map(e => e.message).join(', ') });
    }
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update product (admin/staff only)
router.put('/:id', authenticateToken, authorizeRole('admin', 'staff'), upload.single('image'), async (req, res) => {
  try {
    const product = await Product.findByPk(req.params.id);
    if (!product) {
      return res.status(404).json({ error: 'Product not found' });
    }

    // Convert string numbers to actual numbers for validation
    const processedBody = { ...req.body };
    const numericFields = ['category_id', 'price_per_kg', 'price_per_unit', 'stock_quantity', 'stock_weight', 'calories_per_100g', 'calories_per_unit'];
    
    numericFields.forEach(field => {
      if (processedBody[field] !== undefined && processedBody[field] !== '' && processedBody[field] !== null) {
        processedBody[field] = parseFloat(processedBody[field]);
      } else if (processedBody[field] === '') {
        // Handle empty strings as undefined for optional fields
        if (field !== 'category_id') {
          processedBody[field] = undefined;
        }
      }
    });

    const { error, value } = productSchema.validate(processedBody, { stripUnknown: true });
    if (error) {
      return res.status(400).json({ error: error.details[0].message });
    }

    const productData = { ...value };

    if (req.file) {
      productData.image_url = `/uploads/products/${req.file.filename}`;
    }

    await product.update(productData);

    res.json({
      message: 'Product updated successfully',
      product
    });
  } catch (error) {
    console.error('Update product error:', error);
    if (error.name === 'SequelizeUniqueConstraintError') {
      const field = error.errors?.[0]?.path || 'field';
      const value = error.errors?.[0]?.value || '';
      return res.status(400).json({ error: `A product with this ${field} (${value}) already exists. Please use a different value.` });
    }
    if (error.name === 'SequelizeValidationError') {
      return res.status(400).json({ error: error.errors.map(e => e.message).join(', ') });
    }
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Delete product (admin only)
router.delete('/:id', authenticateToken, authorizeRole('admin'), async (req, res) => {
  try {
    const product = await Product.findByPk(req.params.id);
    if (!product) {
      return res.status(404).json({ error: 'Product not found' });
    }

    // Soft delete
    await product.update({ is_active: false });

    res.json({ message: 'Product deleted successfully' });
  } catch (error) {
    console.error('Delete product error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get categories (public)
router.get('/categories/all', async (req, res) => {
  try {
    const categories = await Category.findAll({
      order: [['name', 'ASC']]
    });

    res.json({ categories });
  } catch (error) {
    console.error('Get categories error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Create category (admin/staff only)
router.post('/categories', authenticateToken, authorizeRole('admin', 'staff'), upload.single('image'), async (req, res) => {
  try {
    const { name, description } = req.body;
    
    if (!name) {
      return res.status(400).json({ error: 'Category name is required' });
    }

    const categoryData = { name, description };
    
    if (req.file) {
      categoryData.image_url = `/uploads/categories/${req.file.filename}`;
    }

    const category = await Category.create(categoryData);

    res.status(201).json({
      message: 'Category created successfully',
      category
    });
  } catch (error) {
    console.error('Create category error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
