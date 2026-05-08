const express = require('express');
const { Op } = require('sequelize');
const { 
  Order, 
  OrderItem, 
  Product, 
  User, 
  UserAnalytics, 
  SalesReport 
} = require('../models');
const { authenticateToken, authorizeRole } = require('../middleware/auth');
const moment = require('moment');

const router = express.Router();

// Get user purchase analytics
router.get('/user-purchases', authenticateToken, async (req, res) => {
  try {
    const analytics = await UserAnalytics.findAll({
      where: { user_id: req.user.id },
      include: [
        {
          model: Product,
          attributes: ['id', 'name', 'image_url', 'pricing_type']
        }
      ],
      order: [['purchase_count', 'DESC']],
      limit: 20
    });

    // Calculate summary statistics
    const totalSpent = analytics.reduce((sum, item) => sum + parseFloat(item.total_spent), 0);
    const totalCalories = analytics.reduce((sum, item) => sum + parseFloat(item.total_calories), 0);
    const totalPurchases = analytics.reduce((sum, item) => sum + item.purchase_count, 0);

    res.json({
      analytics,
      summary: {
        total_spent: totalSpent,
        total_calories: totalCalories,
        total_purchases: totalPurchases,
        unique_products: analytics.length
      }
    });
  } catch (error) {
    console.error('Get user analytics error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get most purchased products (admin/staff only)
router.get('/top-products', authenticateToken, authorizeRole('admin', 'staff'), async (req, res) => {
  try {
    const { period = 'monthly', limit = 10 } = req.query;
    
    let startDate;
    const endDate = moment();
    
    switch (period) {
      case 'daily':
        startDate = moment().subtract(1, 'day');
        break;
      case 'weekly':
        startDate = moment().subtract(7, 'days');
        break;
      case 'monthly':
        startDate = moment().subtract(30, 'days');
        break;
      default:
        startDate = moment().subtract(30, 'days');
    }

    const topProducts = await OrderItem.findAll({
      attributes: [
        'product_id',
        [
          OrderItem.sequelize.fn('SUM', OrderItem.sequelize.col('OrderItem.quantity')),
          'total_quantity'
        ],
        [
          OrderItem.sequelize.fn('SUM', OrderItem.sequelize.col('OrderItem.weight_kg')),
          'total_weight'
        ],
        [
          OrderItem.sequelize.fn('SUM', OrderItem.sequelize.col('OrderItem.total_price')),
          'total_revenue'
        ],
        [
          OrderItem.sequelize.fn('COUNT', OrderItem.sequelize.col('OrderItem.id')),
          'order_count'
        ]
      ],
      include: [
        {
          model: Product,
          attributes: ['id', 'name', 'sku', 'image_url', 'pricing_type']
        },
        {
          model: Order,
          attributes: [],
          required: true,
          where: {
            created_at: {
              [Op.between]: [startDate.toDate(), endDate.toDate()]
            }
          }
        }
      ],
      group: [
        'OrderItem.product_id',
        'Product.id',
        'Product.name',
        'Product.sku',
        'Product.image_url',
        'Product.pricing_type'
      ],
      order: [[OrderItem.sequelize.literal('total_revenue'), 'DESC']],
      subQuery: false,
      limit: parseInt(limit)
    });

    res.json({
      period,
      date_range: {
        start: startDate.format('YYYY-MM-DD'),
        end: endDate.format('YYYY-MM-DD')
      },
      top_products: topProducts
    });
  } catch (error) {
    console.error('Get top products error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get sales analytics (admin/staff only)
router.get('/sales', authenticateToken, authorizeRole('admin', 'staff'), async (req, res) => {
  try {
    const { period = 'monthly', start_date, end_date } = req.query;
    
    let where = {};
    if (start_date && end_date) {
      where.created_at = {
        [Op.between]: [new Date(start_date), new Date(end_date)]
      };
    } else {
      const endDate = moment();
      let startDate;
      
      switch (period) {
        case 'daily':
          startDate = moment().subtract(1, 'day');
          break;
        case 'weekly':
          startDate = moment().subtract(7, 'days');
          break;
        case 'monthly':
          startDate = moment().subtract(30, 'days');
          break;
        case 'yearly':
          startDate = moment().subtract(365, 'days');
          break;
        default:
          startDate = moment().subtract(30, 'days');
      }
      
      where.created_at = {
        [Op.between]: [startDate.toDate(), endDate.toDate()]
      };
    }

    const salesData = await Order.findAll({
      attributes: [
        [
          Order.sequelize.fn('COUNT', Order.sequelize.col('id')),
          'total_orders'
        ],
        [
          Order.sequelize.fn('SUM', Order.sequelize.col('total_amount')),
          'total_revenue'
        ],
        [
          Order.sequelize.fn('AVG', Order.sequelize.col('total_amount')),
          'avg_order_value'
        ],
        [
          Order.sequelize.fn('SUM', Order.sequelize.col('total_calories')),
          'total_calories'
        ]
      ],
      where: { status: 'completed', ...where }
    });

    const dailySales = await Order.findAll({
      attributes: [
        [
          Order.sequelize.fn('DATE', Order.sequelize.col('created_at')),
          'date'
        ],
        [
          Order.sequelize.fn('COUNT', Order.sequelize.col('id')),
          'orders'
        ],
        [
          Order.sequelize.fn('SUM', Order.sequelize.col('total_amount')),
          'revenue'
        ]
      ],
      where: { status: 'completed', ...where },
      group: [Order.sequelize.fn('DATE', Order.sequelize.col('created_at'))],
      order: [[Order.sequelize.fn('DATE', Order.sequelize.col('created_at')), 'ASC']]
    });

    res.json({
      summary: salesData[0] || {
        total_orders: 0,
        total_revenue: 0,
        avg_order_value: 0,
        total_calories: 0
      },
      daily_sales: dailySales,
      period
    });
  } catch (error) {
    console.error('Get sales analytics error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Generate sales report (admin only)
router.post('/generate-report', authenticateToken, authorizeRole('admin'), async (req, res) => {
  try {
    const { report_type, report_date } = req.body;
    
    if (!['daily', 'weekly', 'monthly'].includes(report_type)) {
      return res.status(400).json({ error: 'Invalid report type' });
    }

    let startDate, endDate;
    const date = moment(report_date || moment());
    
    switch (report_type) {
      case 'daily':
        startDate = date.clone().startOf('day');
        endDate = date.clone().endOf('day');
        break;
      case 'weekly':
        startDate = date.clone().startOf('week');
        endDate = date.clone().endOf('week');
        break;
      case 'monthly':
        startDate = date.clone().startOf('month');
        endDate = date.clone().endOf('month');
        break;
    }

    // Get order statistics
    const orderStats = await Order.findAll({
      attributes: [
        [
          Order.sequelize.fn('COUNT', Order.sequelize.col('id')),
          'total_orders'
        ],
        [
          Order.sequelize.fn('SUM', Order.sequelize.col('total_amount')),
          'total_revenue'
        ],
        [
          Order.sequelize.fn('SUM', Order.sequelize.col('total_calories')),
          'total_calories'
        ]
      ],
      where: {
        status: 'completed',
        created_at: {
          [Op.between]: [startDate.toDate(), endDate.toDate()]
        }
      }
    });

    // Get top products
    const topProducts = await OrderItem.findAll({
      attributes: [
        'product_id',
        [
          OrderItem.sequelize.fn('SUM', OrderItem.sequelize.col('OrderItem.total_price')),
          'revenue'
        ],
        [
          OrderItem.sequelize.fn('COUNT', OrderItem.sequelize.col('OrderItem.id')),
          'count'
        ]
      ],
      include: [
        {
          model: Product,
          attributes: ['name']
        }
      ],
      where: {
        created_at: {
          [Op.between]: [startDate.toDate(), endDate.toDate()]
        }
      },
      group: ['OrderItem.product_id', 'Product.id', 'Product.name'],
      order: [[OrderItem.sequelize.literal('revenue'), 'DESC']],
      subQuery: false,
      limit: 10
    });

    const reportData = {
      report_type,
      report_date: startDate.format('YYYY-MM-DD'),
      total_orders: parseInt(orderStats[0]?.dataValues.total_orders) || 0,
      total_revenue: parseFloat(orderStats[0]?.dataValues.total_revenue) || 0,
      total_calories: parseFloat(orderStats[0]?.dataValues.total_calories) || 0,
      top_products: topProducts.map(item => ({
        product_id: item.product_id,
        product_name: item.Product.name,
        revenue: parseFloat(item.dataValues.revenue),
        count: parseInt(item.dataValues.count)
      }))
    };

    // Save report to database
    const [report, created] = await SalesReport.findOrCreate({
      where: {
        report_type,
        report_date: startDate.format('YYYY-MM-DD')
      },
      defaults: reportData
    });

    if (!created) {
      await report.update(reportData);
    }

    res.json({
      message: 'Report generated successfully',
      report: reportData
    });
  } catch (error) {
    console.error('Generate report error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get saved reports (admin/staff only)
router.get('/reports', authenticateToken, authorizeRole('admin', 'staff'), async (req, res) => {
  try {
    const { report_type, start_date, end_date, page = 1, limit = 20 } = req.query;
    
    const where = {};
    if (report_type) where.report_type = report_type;
    if (start_date && end_date) {
      where.report_date = {
        [Op.between]: [start_date, end_date]
      };
    }

    const offset = (page - 1) * limit;

    const { count, rows: reports } = await SalesReport.findAndCountAll({
      where,
      limit: parseInt(limit),
      offset: parseInt(offset),
      order: [['report_date', 'DESC']]
    });

    res.json({
      reports,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: count,
        pages: Math.ceil(count / limit)
      }
    });
  } catch (error) {
    console.error('Get reports error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Delete a report (admin only)
router.delete('/reports/:id', authenticateToken, authorizeRole('admin'), async (req, res) => {
  try {
    const report = await SalesReport.findByPk(req.params.id);
    if (!report) {
      return res.status(404).json({ error: 'Report not found' });
    }
    await report.destroy();
    res.json({ message: 'Report deleted successfully' });
  } catch (error) {
    console.error('Delete report error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
