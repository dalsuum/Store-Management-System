const { User, UserAnalytics, OrderItem, Product } = require('../models');
const { sequelize } = require('../models');

/**
 * Analytics Service - Handles user health analytics and reporting
 * Separates business logic from database operations
 */
class AnalyticsService {
  /**
   * Update user analytics after purchase
   * @param {number} userId - User ID
   * @param {number} orderId - Order ID
   * @returns {Promise<Object>} Updated analytics
   */
  static async updateUserAnalytics(userId, orderId) {
    try {
      // Get all items from the order
      const orderItems = await OrderItem.findAll({
        where: { order_id: orderId },
        include: [{
          model: Product,
          attributes: ['product_id', 'name']
        }]
      });

      if (!orderItems || orderItems.length === 0) {
        throw new Error('No items found in order');
      }

      const results = [];
      
      // Process each item in the order
      for (const item of orderItems) {
        const productId = item.Product.product_id;
        
        // Find existing analytics record
        let analytics = await UserAnalytics.findOne({
          where: { user_id: userId, product_id: productId }
        });

        if (analytics) {
          // Update existing record
          analytics.purchase_count += 1;
          analytics.total_quantity += item.quantity;
          analytics.total_weight_kg += item.weight_kg;
          analytics.total_spent += item.total_price;
          analytics.total_calories += item.calories_total;
          analytics.last_purchase_date = new Date();
          await analytics.save();
        } else {
          // Create new analytics record
          analytics = await UserAnalytics.create({
            user_id: userId,
            product_id: productId,
            purchase_count: 1,
            total_quantity: item.quantity,
            total_weight_kg: item.weight_kg,
            total_spent: item.total_price,
            total_calories: item.calories_total,
            first_purchase_date: new Date(),
            last_purchase_date: new Date()
          });
        }

        results.push({
          product_id: productId,
          product_name: item.Product.name,
          purchase_count: analytics.purchase_count,
          total_spent: analytics.total_spent,
          total_calories: analytics.total_calories
        });
      }

      return {
        success: true,
        updated_items: results,
        message: `Updated analytics for ${results.length} products`
      };
    } catch (error) {
      throw new Error(`Failed to update user analytics: ${error.message}`);
    }
  }

  /**
   * Get user health summary
   * @param {number} userId - User ID
   * @param {string} period - Period ('daily', 'weekly', 'monthly', 'yearly')
   * @returns {Promise<Object>} User health summary
   */
  static async getUserHealthSummary(userId, period = 'monthly') {
    try {
      // Calculate date range based on period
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
        case 'yearly':
          startDate = new Date(now.getFullYear(), 0, 1);
          break;
        default:
          startDate = new Date(now.getFullYear(), now.getMonth(), 1);
      }

      // Get user analytics for the period
      const analytics = await UserAnalytics.findAll({
        where: {
          user_id: userId,
          last_purchase_date: {
            [sequelize.Op.gte]: startDate
          }
        },
        include: [{
          model: Product,
          attributes: ['name', 'calories_per_unit', 'calories_per_kg', 'unit_of_measure']
        }],
        order: [['total_calories', 'DESC']]
      });

      // Calculate totals
      const totalCalories = analytics.reduce((sum, item) => sum + item.total_calories, 0);
      const totalSpent = analytics.reduce((sum, item) => sum + item.total_spent, 0);
      const totalItems = analytics.length;
      const totalQuantity = analytics.reduce((sum, item) => sum + item.total_quantity, 0);
      const totalWeight = analytics.reduce((sum, item) => sum + item.total_weight_kg, 0);

      // Get frequently bought items
      const frequentlyBought = analytics
        .sort((a, b) => b.purchase_count - a.purchase_count)
        .slice(0, 10)
        .map(item => ({
          product_id: item.product_id,
          product_name: item.Product.name,
          purchase_count: item.purchase_count,
          total_quantity: item.total_quantity,
          total_weight_kg: item.total_weight_kg,
          total_spent: item.total_spent,
          total_calories: item.total_calories,
          avg_price_per_item: item.total_spent / item.purchase_count
        }));

      // Get top calorie items
      const topCalorieItems = analytics
        .sort((a, b) => b.total_calories - a.total_calories)
        .slice(0, 5)
        .map(item => ({
          product_id: item.product_id,
          product_name: item.Product.name,
          total_calories: item.total_calories,
          unit_of_measure: item.Product.unit_of_measure
        }));

      return {
        user_id: userId,
        period,
        date_range: {
          start: startDate,
          end: now
        },
        summary: {
          total_calories: parseFloat(totalCalories.toFixed(2)),
          total_spent: parseFloat(totalSpent.toFixed(2)),
          total_items_bought: totalItems,
          total_quantity: totalQuantity,
          total_weight_kg: parseFloat(totalWeight.toFixed(3))
        },
        frequently_bought,
        top_calorie_items,
        health_insights: this.generateHealthInsights(totalCalories, period)
      };
    } catch (error) {
      throw new Error(`Failed to get user health summary: ${error.message}`);
    }
  }

  /**
   * Generate health insights based on calorie consumption
   * @param {number} totalCalories - Total calories consumed
   * @param {string} period - Period
   * @returns {Object} Health insights
   */
  static generateHealthInsights(totalCalories, period) {
    const insights = {
      daily_average: 0,
      health_status: 'unknown',
      recommendations: []
    };

    // Calculate daily average
    let days = 1;
    switch (period) {
      case 'daily':
        days = 1;
        break;
      case 'weekly':
        days = 7;
        break;
      case 'monthly':
        days = 30;
        break;
      case 'yearly':
        days = 365;
        break;
    }

    insights.daily_average = parseFloat((totalCalories / days).toFixed(2));

    // Health status based on daily average calories
    if (insights.daily_average < 1500) {
      insights.health_status = 'underweight';
      insights.recommendations.push('Consider increasing calorie intake');
    } else if (insights.daily_average > 2500) {
      insights.health_status = 'overweight';
      insights.recommendations.push('Consider reducing calorie intake');
    } else {
      insights.health_status = 'healthy';
      insights.recommendations.push('Maintain current calorie intake');
    }

    // Additional recommendations
    if (insights.daily_average > 3000) {
      insights.recommendations.push('High calorie intake - consult nutritionist');
    }

    return insights;
  }

  /**
   * Get user purchase history
   * @param {number} userId - User ID
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Purchase history
   */
  static async getUserPurchaseHistory(userId, options = {}) {
    try {
      const { limit = 50, offset = 0, sortBy = 'last_purchase_date' } = options;

      const analytics = await UserAnalytics.findAll({
        where: { user_id: userId },
        include: [{
          model: Product,
          attributes: ['name', 'image_url', 'unit_of_measure']
        }],
        order: [[sortBy, 'DESC']],
        limit,
        offset
      });

      return analytics.map(item => ({
        product_id: item.product_id,
        product_name: item.Product.name,
        product_image: item.Product.image_url,
        unit_of_measure: item.Product.unit_of_measure,
        purchase_count: item.purchase_count,
        total_quantity: item.total_quantity,
        total_weight_kg: item.total_weight_kg,
        total_spent: parseFloat(item.total_spent.toFixed(2)),
        total_calories: parseFloat(item.total_calories.toFixed(2)),
        first_purchase_date: item.first_purchase_date,
        last_purchase_date: item.last_purchase_date
      }));
    } catch (error) {
      throw new Error(`Failed to get purchase history: ${error.message}`);
    }
  }
}

module.exports = AnalyticsService;
