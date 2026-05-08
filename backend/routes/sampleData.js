const express = require('express');
const SampleDataService = require('../services/sampleDataService');
const router = express.Router();

/**
 * Sample Data Routes - Create comprehensive test data
 * ERP standard functionality with realistic sample data
 */

// Create all sample data
router.post('/create-all', async (req, res) => {
  try {
    const result = await SampleDataService.createAllSampleData();
    
    res.json({
      success: true,
      data: result.data,
      message: result.message
    });
  } catch (error) {
    console.error('Create sample data error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Clear all sample data
router.delete('/clear-all', async (req, res) => {
  try {
    const result = await SampleDataService.clearAllSampleData();
    
    res.json({
      success: true,
      message: result.message
    });
  } catch (error) {
    console.error('Clear sample data error:', error);
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
