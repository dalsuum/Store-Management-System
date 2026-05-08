const express = require('express');
const AnalyticsService = require('../services/analyticsService');
const ReportService = require('../services/reportService');
const router = express.Router();

/**
 * Enhanced Analytics Routes - Integrates AnalyticsService and ReportService
 * Handles user analytics and admin reporting with clean separation of concerns
 */

// Update user analytics after purchase
router.post('/update-user-analytics', async (req, res) => {
  try {
    const { user_id, order_id } = req.body;
    
    if (!user_id || !order_id) {
      return res.status(400).json({ error: 'User ID and Order ID are required' });
    }

    const result = await AnalyticsService.updateUserAnalytics(user_id, order_id);

    res.json({
      success: true,
      data: result
    });
  } catch (error) {
    console.error('Update user analytics error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Get user health summary
router.get('/user-health-summary/:userId', async (req, res) => {
  try {
    const { userId } = req.params;
    const { period = 'monthly' } = req.query;

    const summary = await AnalyticsService.getUserHealthSummary(userId, period);

    res.json({
      success: true,
      data: summary
    });
  } catch (error) {
    console.error('Get user health summary error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Get user purchase history
router.get('/user-purchase-history/:userId', async (req, res) => {
  try {
    const { userId } = req.params;
    const { limit = 50, offset = 0, sort_by = 'last_purchase_date' } = req.query;

    const options = {
      limit: parseInt(limit),
      offset: parseInt(offset),
      sortBy: sort_by
    };

    const history = await AnalyticsService.getUserPurchaseHistory(userId, options);

    res.json({
      success: true,
      data: history
    });
  } catch (error) {
    console.error('Get user purchase history error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Generate sales report
router.post('/generate-sales-report', async (req, res) => {
  try {
    const { type = 'daily', date } = req.body;

    const report = await ReportService.generateSalesReport(type, date);

    res.json({
      success: true,
      data: report
    });
  } catch (error) {
    console.error('Generate sales report error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Get most purchased items
router.get('/most-purchased', async (req, res) => {
  try {
    const { limit = 20, period = 'monthly', category_id } = req.query;

    const options = {
      limit: parseInt(limit),
      period,
      category_id
    };

    const items = await ReportService.getMostPurchasedItems(options);

    res.json({
      success: true,
      data: items
    });
  } catch (error) {
    console.error('Get most purchased items error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Get sales analytics dashboard data
router.get('/sales-analytics', async (req, res) => {
  try {
    const { period = 'weekly' } = req.query;

    const analytics = await ReportService.getSalesAnalytics(period);

    res.json({
      success: true,
      data: analytics
    });
  } catch (error) {
    console.error('Get sales analytics error:', error);
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
