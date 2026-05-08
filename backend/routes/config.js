const express = require('express');
const ConfigService = require('../services/configService');
const router = express.Router();

/**
 * System Configuration Routes - Integrates ConfigService
 * Handles system configuration with clean separation of concerns
 */

// Get all system settings
router.get('/', async (req, res) => {
  try {
    const settings = await ConfigService.getSystemSettings();

    res.json({
      success: true,
      data: settings
    });
  } catch (error) {
    console.error('Get system settings error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Get specific system setting
router.get('/:key', async (req, res) => {
  try {
    const { key } = req.params;

    const setting = await ConfigService.getSetting(key);

    res.json({
      success: true,
      data: setting
    });
  } catch (error) {
    console.error('Get setting error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Update system settings
router.put('/', async (req, res) => {
  try {
    const configData = req.body;
    
    if (!configData || Object.keys(configData).length === 0) {
      return res.status(400).json({ error: 'Configuration data is required' });
    }

    // Validate configuration data
    const validation = ConfigService.validateConfigData(configData);
    if (!validation.is_valid) {
      return res.status(400).json({ 
        error: 'Validation failed', 
        details: validation.errors,
        warnings: validation.warnings
      });
    }

    const result = await ConfigService.updateSystemSettings(configData);

    res.json({
      success: true,
      data: result
    });
  } catch (error) {
    console.error('Update system settings error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Update a single system setting
router.put('/:key', async (req, res) => {
  try {
    const { key } = req.params;
    const { value } = req.body;
    
    if (value === undefined) {
      return res.status(400).json({ error: 'Value is required' });
    }

    const result = await ConfigService.updateSetting(key, value);

    res.json({
      success: true,
      data: result
    });
  } catch (error) {
    console.error('Update setting error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Initialize default configuration
router.post('/initialize', async (req, res) => {
  try {
    const result = await ConfigService.initializeDefaultConfig();

    res.json({
      success: true,
      data: result
    });
  } catch (error) {
    console.error('Initialize config error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Get configuration validation rules
router.get('/validation/rules', async (req, res) => {
  try {
    const defaultConfig = ConfigService.getDefaultConfig();
    
    const rules = Object.keys(defaultConfig).map(key => ({
      key,
      type: typeof defaultConfig[key],
      description: ConfigService.getConfigDescription(key),
      required: true
    }));

    res.json({
      success: true,
      data: rules
    });
  } catch (error) {
    console.error('Get validation rules error:', error);
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
