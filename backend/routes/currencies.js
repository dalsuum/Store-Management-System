const express = require('express');
const Joi = require('joi');
const { Currency } = require('../models');
const { authenticateToken, authorizeRole } = require('../middleware/auth');

const router = express.Router();

// Validation schemas
const currencySchema = Joi.object({
  code: Joi.string().length(3).uppercase().required(),
  name: Joi.string().min(2).max(100).required(),
  symbol: Joi.string().min(1).max(5).required(),
  exchange_rate: Joi.number().min(0).default(1.0),
  is_default: Joi.boolean().default(false),
  is_active: Joi.boolean().default(true)
});

// Get all active currencies (public)
router.get('/', async (req, res) => {
  try {
    const currencies = await Currency.getActive();
    res.json({ currencies });
  } catch (error) {
    console.error('Get currencies error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get default currency (public)
router.get('/default', async (req, res) => {
  try {
    const defaultCurrency = await Currency.getDefault();
    if (!defaultCurrency) {
      return res.status(404).json({ error: 'No default currency set' });
    }
    res.json({ currency: defaultCurrency });
  } catch (error) {
    console.error('Get default currency error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Create currency (admin only)
router.post('/', authenticateToken, authorizeRole('admin'), async (req, res) => {
  try {
    const { error } = currencySchema.validate(req.body);
    if (error) {
      return res.status(400).json({ error: error.details[0].message });
    }

    const currency = await Currency.create(req.body);
    res.status(201).json({
      message: 'Currency created successfully',
      currency
    });
  } catch (error) {
    console.error('Create currency error:', error);
    if (error.name === 'SequelizeUniqueConstraintError') {
      return res.status(400).json({ error: 'Currency code already exists' });
    }
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update currency (admin only)
router.put('/:id', authenticateToken, authorizeRole('admin'), async (req, res) => {
  try {
    const currency = await Currency.findByPk(req.params.id);
    if (!currency) {
      return res.status(404).json({ error: 'Currency not found' });
    }

    const { error } = currencySchema.validate(req.body);
    if (error) {
      return res.status(400).json({ error: error.details[0].message });
    }

    await currency.update(req.body);
    res.json({
      message: 'Currency updated successfully',
      currency
    });
  } catch (error) {
    console.error('Update currency error:', error);
    if (error.name === 'SequelizeUniqueConstraintError') {
      return res.status(400).json({ error: 'Currency code already exists' });
    }
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Set default currency (admin only)
router.put('/:id/set-default', authenticateToken, authorizeRole('admin'), async (req, res) => {
  try {
    const currency = await Currency.findByPk(req.params.id);
    if (!currency) {
      return res.status(404).json({ error: 'Currency not found' });
    }

    // Set this currency as default (hook will handle unsetting others)
    await currency.update({ is_default: true });
    
    res.json({
      message: 'Default currency set successfully',
      currency
    });
  } catch (error) {
    console.error('Set default currency error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Delete currency (admin only)
router.delete('/:id', authenticateToken, authorizeRole('admin'), async (req, res) => {
  try {
    const currency = await Currency.findByPk(req.params.id);
    if (!currency) {
      return res.status(404).json({ error: 'Currency not found' });
    }

    if (currency.is_default) {
      return res.status(400).json({ error: 'Cannot delete default currency' });
    }

    await currency.destroy();
    res.json({ message: 'Currency deleted successfully' });
  } catch (error) {
    console.error('Delete currency error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Convert price between currencies (public)
router.post('/convert', async (req, res) => {
  try {
    const schema = Joi.object({
      amount: Joi.number().min(0).required(),
      from: Joi.string().length(3).uppercase().required(),
      to: Joi.string().length(3).uppercase().required()
    });

    const { error } = schema.validate(req.body);
    if (error) {
      return res.status(400).json({ error: error.details[0].message });
    }

    const { amount, from, to } = req.body;
    const convertedAmount = await Currency.convertPrice(amount, from, to);
    
    res.json({
      original: { amount, currency: from },
      converted: { amount: convertedAmount, currency: to }
    });
  } catch (error) {
    console.error('Convert currency error:', error);
    res.status(500).json({ error: error.message || 'Internal server error' });
  }
});

module.exports = router;
