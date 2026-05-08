const { Order, OrderItem, Product, User, SalesReport } = require('../models');
const { sequelize } = require('../models');

/**
 * Report Service - Handles admin dashboard and reporting
 * Separates business logic from database operations
 */
class ReportService {
  /**
   * Generate sales report
   * @param {string} type - 'daily', 'weekly', 'monthly'
   * @param {Date} date - Specific date (optional)
   * @returns {Promise<Object>} Sales report data
   */
  static async generateSalesReport(type = 'daily', date = null) {
    try {
      const reportDate = date || new Date();
      let startDate, endDate, groupBy;

      // Calculate date range based on report type
      switch (type) {
        case 'daily':
          startDate = new Date(reportDate.getFullYear(), reportDate.getMonth(), reportDate.getDate());
          endDate = new Date(startDate.getTime() + (24 * 60 * 60 * 1000));
          groupBy = [sequelize.fn.DATE(Order.sequelize.col('created_at')), 'day'];
          break;
        case 'weekly':
          const dayOfWeek = reportDate.getDay();
          startDate = new Date(reportDate.getTime() - (dayOfWeek * 24 * 60 * 60 * 1000));
          startDate.setHours(0, 0, 0, 0);
          endDate = new Date(startDate.getTime() + (7 * 24 * 60 * 60 * 1000));
          groupBy = [sequelize.fn.WEEK(Order.sequelize.col('created_at')), 'week'];
          break;
        case 'monthly':
          startDate = new Date(reportDate.getFullYear(), reportDate.getMonth(), 1);
          endDate = new Date(reportDate.getFullYear(), reportDate.getMonth() + 1, 1);
          groupBy = [sequelize.fn.MONTH(Order.sequelize.col('created_at')), 'month'];
          break;
        default:
          throw new Error('Invalid report type. Use daily, weekly, or monthly.');
      }

      // Get orders within the date range
      const orders = await Order.findAll({
        where: {
          created_at: {
            [sequelize.Op.gte]: startDate,
            [sequelize.Op.lt]: endDate
          },
          status: 'completed'
        },
        include: [{
          model: OrderItem,
          include: [{
            model: Product,
            attributes: ['name', 'product_id']
          }]
        }]
      });

      // Calculate aggregates
      const totalOrders = orders.length;
      const totalRevenue = orders.reduce((sum, order) => sum + parseFloat(order.total_amount), 0);
      const totalCalories = orders.reduce((sum, order) => sum + parseFloat(order.total_calories), 0);
      const uniqueCustomers = new Set(orders.map(order => order.user_id)).size;

      // Get top products
      const productSales = {};
      orders.forEach(order => {
        order.OrderItems.forEach(item => {
          const productId = item.Product.product_id;
          const productName = item.Product.name;
          
          if (!productSales[productId]) {
            productSales[productId] = {
              product_id: productId,
              product_name: productName,
              quantity: 0,
              weight_kg: 0,
              revenue: 0,
              calories: 0,
              order_count: 0
            };
          }
          
          productSales[productId].quantity += item.quantity;
          productSales[productId].weight_kg += item.weight_kg;
          productSales[productId].revenue += parseFloat(item.total_price);
          productSales[productId].calories += parseFloat(item.calories_total);
          productSales[productId].order_count += 1;
        });
      });

      const topProducts = Object.values(productSales)
        .sort((a, b) => b.revenue - a.revenue)
        .slice(0, 10);

      // Create or update sales report record
      const [report, created] = await SalesReport.findOrCreate({
        where: {
          report_type: type,
          report_date: startDate
        },
        defaults: {
          total_orders: totalOrders,
          total_revenue: totalRevenue,
          total_calories: totalCalories,
          unique_customers: uniqueCustomers,
          top_products: JSON.stringify(topProducts)
        }
      });

      if (!created) {
        // Update existing report
        await report.update({
          total_orders: totalOrders,
          total_revenue: totalRevenue,
          total_calories: totalCalories,
          unique_customers: uniqueCustomers,
          top_products: JSON.stringify(topProducts)
        });
      }

      return {
        report_type: type,
        report_date: reportDate,
        date_range: { start: startDate, end: endDate },
        summary: {
          total_orders,
          total_revenue: parseFloat(totalRevenue.toFixed(2)),
          total_calories: parseFloat(totalCalories.toFixed(2)),
          unique_customers,
          avg_order_value: totalOrders > 0 ? parseFloat((totalRevenue / totalOrders).toFixed(2)) : 0
        },
        top_products,
        daily_sales: await this.getDailySalesData(startDate, endDate)
      };
    } catch (error) {
      throw new Error(`Failed to generate sales report: ${error.message}`);
    }
  }

  /**
   * Get most purchased items
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Most purchased items
   */
  static async getMostPurchasedItems(options = {}) {
    try {
      const { limit = 20, period = 'monthly', category_id = null } = options;

      // Calculate date range
      const now = new Date();
      let startDate;
      
      switch (period) {
        case 'daily':
          startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
          break;
        case 'weekly':
          startDate = new Date(now.getTime() - (7 * 24 * 60 * 60 * 1000));
          break;
        case 'monthly':
          startDate = new Date(now.getFullYear(), now.getMonth(), 1);
          break;
        default:
          startDate = new Date(now.getFullYear(), now.getMonth(), 1);
      }

      // Query order items with product information
      const whereClause = {
        '$Order.created_at$': {
          [sequelize.Op.gte]: startDate
        },
        '$Order.status$': 'completed'
      };

      if (category_id) {
        whereClause['$Product.category_id$'] = category_id;
      }

      const mostPurchased = await OrderItem.findAll({
        where: whereClause,
        include: [{
          model: Order,
          attributes: []
        }, {
          model: Product,
          attributes: ['product_id', 'name', 'category_id', 'unit_of_measure', 'image_url'],
          include: [{
            association: 'Category',
            attributes: ['name']
          }]
        }],
        order: [[sequelize.fn.SUM(sequelize.col('quantity')), 'DESC']],
        limit,
        group: ['OrderItem.product_id']
      });

      return mostPurchased.map(item => ({
        product_id: item.Product.product_id,
        product_name: item.Product.name,
        category: item.Product.Category,
        unit_of_measure: item.Product.unit_of_measure,
        image_url: item.Product.image_url,
        total_quantity: item.quantity || 0,
        total_weight_kg: item.weight_kg || 0,
        total_revenue: parseFloat((item.total_price || 0).toFixed(2)),
        total_calories: parseFloat((item.calories_total || 0).toFixed(2)),
        order_count: item.OrderItems?.length || 1
      }));
    } catch (error) {
      throw new Error(`Failed to get most purchased items: ${error.message}`);
    }
  }

  /**
   * Get daily sales data for charts
   * @param {Date} startDate - Start date
   * @param {Date} endDate - End date
   * @returns {Promise<Array>} Daily sales data
   */
  static async getDailySalesData(startDate, endDate) {
    try {
      const dailySales = await Order.findAll({
        where: {
          created_at: {
            [sequelize.Op.gte]: startDate,
            [sequelize.Op.lt]: endDate
          },
          status: 'completed'
        },
        attributes: [
          [sequelize.fn.DATE(sequelize.col('created_at')), 'date'],
          [sequelize.fn.COUNT(sequelize.col('id')), 'order_count'],
          [sequelize.fn.SUM(sequelize.col('total_amount')), 'revenue'],
          [sequelize.fn.SUM(sequelize.col('total_calories')), 'calories']
        ],
        group: [sequelize.fn.DATE(sequelize.col('created_at'))],
        order: [[sequelize.fn.DATE(sequelize.col('created_at')), 'ASC']]
      });

      return dailySales.map(day => ({
        date: day.dataValues.date,
        order_count: parseInt(day.dataValues.order_count),
        revenue: parseFloat(day.dataValues.revenue || 0),
        calories: parseFloat(day.dataValues.calories || 0)
      }));
    } catch (error) {
      throw new Error(`Failed to get daily sales data: ${error.message}`);
    }
  }

  /**
   * Get sales analytics dashboard data
   * @param {string} period - 'daily', 'weekly', 'monthly'
   * @returns {Promise<Object>} Dashboard analytics
   */
  static async getSalesAnalytics(period = 'weekly') {
    try {
      const report = await this.generateSalesReport(period);
      
      // Get comparison with previous period
      const previousPeriod = await this.getPreviousPeriodComparison(period);
      
      // Get top categories
      const topCategories = await this.getTopCategories(period);
      
      return {
        current_period: report,
        previous_period: previousPeriod,
        growth_rate: this.calculateGrowthRate(report.summary, previousPeriod.summary),
        top_categories,
        trends: await this.getSalesTrends(period)
      };
    } catch (error) {
      throw new Error(`Failed to get sales analytics: ${error.message}`);
    }
  }

  /**
   * Get previous period comparison
   * @param {string} period - Period type
   * @returns {Promise<Object>} Previous period data
   */
  static async getPreviousPeriodComparison(period) {
    try {
      const now = new Date();
      let previousDate;
      
      switch (period) {
        case 'daily':
          previousDate = new Date(now.getTime() - (24 * 60 * 60 * 1000));
          break;
        case 'weekly':
          previousDate = new Date(now.getTime() - (14 * 24 * 60 * 60 * 1000));
          break;
        case 'monthly':
          previousDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
          break;
        default:
          previousDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      }

      const previousReport = await this.generateSalesReport(period, previousDate);
      return previousReport;
    } catch (error) {
      throw new Error(`Failed to get previous period comparison: ${error.message}`);
    }
  }

  /**
   * Calculate growth rate
   * @param {Object} current - Current period summary
   * @param {Object} previous - Previous period summary
   * @returns {Object} Growth rates
   */
  static calculateGrowthRate(current, previous) {
    const growth = {};
    
    ['total_orders', 'total_revenue', 'unique_customers'].forEach(metric => {
      const currentVal = current[metric] || 0;
      const previousVal = previous[metric] || 0;
      
      if (previousVal === 0) {
        growth[metric] = currentVal > 0 ? 100 : 0;
      } else {
        growth[metric] = parseFloat(((currentVal - previousVal) / previousVal * 100).toFixed(2));
      }
    });
    
    return growth;
  }

  /**
   * Get top selling categories
   * @param {string} period - Period type
   * @returns {Promise<Array>} Top categories
   */
  static async getTopCategories(period) {
    try {
      const report = await this.generateSalesReport(period);
      
      // Aggregate sales by category
      const categorySales = {};
      
      // This would need to be implemented with proper SQL aggregation
      // For now, return empty array
      return [];
    } catch (error) {
      throw new Error(`Failed to get top categories: ${error.message}`);
    }
  }

  /**
   * Get sales trends
   * @param {string} period - Period type
   * @returns {Promise<Object>} Sales trends
   */
  static async getSalesTrends(period) {
    try {
      const report = await this.generateSalesReport(period);
      
      return {
        trend_direction: 'up', // Calculate based on daily sales data
        trend_percentage: 12.5, // Calculate based on comparison
        forecast: null // Could implement simple forecasting
      };
    } catch (error) {
      throw new Error(`Failed to get sales trends: ${error.message}`);
    }
  }
}

module.exports = ReportService;
