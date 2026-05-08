const { User, UserAnalytics } = require('../models');
const { sequelize } = require('../models');
const { Op } = require('sequelize');
const bcrypt = require('bcryptjs');

/**
 * User CRUD Service - Complete user management with role-based access
 * ERP standard functionality with role management
 */
class UserCRUDService {
  /**
   * Create new user
   * @param {Object} userData - User information
   * @returns {Promise<Object>} Created user
   */
  static async createUser(userData) {
    try {
      // Validate required fields
      const requiredFields = ['name', 'email', 'password', 'role'];
      const missingFields = requiredFields.filter(field => !userData[field]);
      
      if (missingFields.length > 0) {
        throw new Error(`Missing required fields: ${missingFields.join(', ')}`);
      }

      // Validate email
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(userData.email)) {
        throw new Error('Invalid email format');
      }

      // Validate password
      if (!userData.password || userData.password.length < 6) {
        throw new Error('Password must be at least 6 characters long');
      }

      // Validate role
      const validRoles = ['customer', 'admin', 'staff'];
      if (!validRoles.includes(userData.role)) {
        throw new Error('Invalid user role');
      }

      // Generate user ID
      const user_id = await this.generateUserId(userData.role);

      // Hash password
      const password_hash = await bcrypt.hash(userData.password, 10);

      // Create user
      const user = await User.create({
        user_id,
        name: userData.name,
        email: userData.email,
        password_hash,
        role: userData.role,
        phone: userData.phone || ''
      });

      return {
        success: true,
        data: {
          id: user.id,
          user_id: user.user_id,
          name: user.name,
          email: user.email,
          role: user.role,
          phone: user.phone,
          created_at: user.created_at
        },
        message: 'User created successfully'
      };
    } catch (error) {
      console.error('User creation error details:', {
        name: error.name,
        message: error.message,
        errors: error.errors
      });
      throw new Error(`Failed to create user: ${error.message}`);
    }
  }

  /**
   * Get all users with filtering and pagination
   * @param {Object} filters - Filter options
   * @returns {Promise<Object>} Users list with pagination
   */
  static async getAllUsers(filters = {}) {
    try {
      const {
        page = 1,
        limit = 20,
        search = '',
        role = null,
        status = null,
        sort_by = 'created_at',
        sort_order = 'DESC'
      } = filters;

      const whereClause = {};
      
      // Search filter
      if (search) {
        whereClause[Op.or] = [
          { name: { [Op.like]: `%${search}%` } },
          { email: { [Op.like]: `%${search}%` } },
          { user_id: { [Op.like]: `%${search}%` } }
        ];
      }

      // Role filter
      if (role) {
        whereClause.role = role;
      }

      // Status filter - removed as is_active field doesn't exist in schema
      // if (status !== null) {
      //   whereClause.is_active = status === 'active';
      // }

      const offset = (page - 1) * limit;

      const { count, rows } = await User.findAndCountAll({
        where: whereClause,
        attributes: { exclude: ['password_hash'] },
        order: [[sort_by, sort_order.toUpperCase()]],
        limit,
        offset
      });

      return {
        success: true,
        data: rows,
        pagination: {
          current_page: page,
          total_pages: Math.ceil(count / limit),
          total_items: count,
          items_per_page: limit
        }
      };
    } catch (error) {
      throw new Error(`Failed to get users: ${error.message}`);
    }
  }

  /**
   * Get user by ID
   * @param {number} userId - User ID
   * @returns {Promise<Object>} User details
   */
  static async getUserById(userId) {
    try {
      const user = await User.findByPk(userId, {
        attributes: { exclude: ['password_hash'] }
      });

      if (!user) {
        throw new Error('User not found');
      }

      return {
        success: true,
        data: user
      };
    } catch (error) {
      throw new Error(`Failed to get user: ${error.message}`);
    }
  }

  /**
   * Update user
   * @param {number} userId - User ID
   * @param {Object} updateData - User data to update
   * @returns {Promise<Object>} Updated user
   */
  static async updateUser(userId, updateData) {
    try {
      const user = await User.findByPk(userId);
      
      if (!user) {
        throw new Error('User not found');
      }

      // Validate role change
      if (updateData.role) {
        const validRoles = ['customer', 'admin', 'staff'];
        if (!validRoles.includes(updateData.role)) {
          throw new Error('Invalid user role');
        }
      }

      // Validate email if provided
      if (updateData.email) {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(updateData.email)) {
          throw new Error('Invalid email format');
        }
      }

      // Hash password if provided
      if (updateData.password) {
        if (updateData.password.length < 6) {
          throw new Error('Password must be at least 6 characters long');
        }
        updateData.password_hash = await bcrypt.hash(updateData.password, 10);
        delete updateData.password;
      }

      await user.update(updateData);

      return {
        success: true,
        data: user,
        message: 'User updated successfully'
      };
    } catch (error) {
      throw new Error(`Failed to update user: ${error.message}`);
    }
  }

  /**
   * Delete user (soft delete)
   * @param {number} userId - User ID
   * @returns {Promise<Object>} Deletion result
   */
  static async deleteUser(userId) {
    try {
      const user = await User.findByPk(userId);
      
      if (!user) {
        throw new Error('User not found');
      }

      // Check if user has active orders
      const [orderCount] = await sequelize.query(`
        SELECT COUNT(*) as active_orders 
        FROM orders 
        WHERE user_id = ? AND status IN ('pending', 'processing')
      `, {
        replacements: [userId]
      });

      if (orderCount[0].active_orders > 0) {
        throw new Error('Cannot delete user - user has active orders');
      }

      // Prevent self-deletion for admin - removed is_active check
      // if (user.role === 'admin') {
      //   const adminCount = await User.count({
      //     where: { 
      //       role: 'admin',
      //       is_active: true
      //     }
      //   });

      //   if (adminCount <= 1) {
      //     throw new Error('Cannot delete the only admin user');
      //   }
      // }

      // Soft delete - removed as is_active field doesn't exist
      // await user.update({ is_active: false });
      
      // For now, we'll skip actual deletion to prevent data loss
      throw new Error('User deletion is disabled due to schema limitations');

      return {
        success: true,
        message: 'User deleted successfully'
      };
    } catch (error) {
      throw new Error(`Failed to delete user: ${error.message}`);
    }
  }

  /**
   * Restore deleted user
   * @param {number} userId - User ID
   * @returns {Promise<Object>} Restore result
   */
  static async restoreUser(userId) {
    try {
      const user = await User.findByPk(userId);
      
      if (!user) {
        throw new Error('User not found');
      }

      // Restore user - removed as is_active field doesn't exist
      // await user.update({ is_active: true });
      
      throw new Error('User restoration is disabled due to schema limitations');

      return {
        success: true,
        data: user,
        message: 'User restored successfully'
      };
    } catch (error) {
      throw new Error(`Failed to restore user: ${error.message}`);
    }
  }

  /**
   * Change user password
   * @param {number} userId - User ID
   * @param {string} currentPassword - Current password
   * @param {string} newPassword - New password
   * @returns {Promise<Object>} Password change result
   */
  static async changePassword(userId, currentPassword, newPassword) {
    try {
      const user = await User.findByPk(userId);
      
      if (!user) {
        throw new Error('User not found');
      }

      // Verify current password
      const isCurrentPasswordValid = await bcrypt.compare(currentPassword, user.password_hash);
      
      if (!isCurrentPasswordValid) {
        throw new Error('Current password is incorrect');
      }

      // Validate new password
      if (newPassword.length < 6) {
        throw new Error('New password must be at least 6 characters long');
      }

      // Hash new password
      const newPasswordHash = await bcrypt.hash(newPassword, 10);

      // Update password
      await user.update({ password_hash: newPasswordHash });

      return {
        success: true,
        message: 'Password changed successfully'
      };
    } catch (error) {
      throw new Error(`Failed to change password: ${error.message}`);
    }
  }

  /**
   * Toggle user status
   * @param {number} userId - User ID
   * @returns {Promise<Object>} Toggle result
   */
  static async toggleUserStatus(userId) {
    try {
      const user = await User.findByPk(userId);
      
      if (!user) {
        throw new Error('User not found');
      }

      // Prevent self-deactivation for admin - removed as is_active field doesn't exist
      // if (user.role === 'admin') {
      //   const adminCount = await User.count({
      //     where: { 
      //       role: 'admin',
      //       is_active: true
      //     }
      //   });

      //   if (adminCount <= 1) {
      //     throw new Error('Cannot deactivate the only admin user');
      //   }
      // }

      throw new Error('User status toggle is disabled due to schema limitations');

      return {
        success: true,
        data: user,
        message: `User status toggle is disabled due to schema limitations`
      };
    } catch (error) {
      throw new Error(`Failed to toggle user status: ${error.message}`);
    }
  }

  /**
   * Get user statistics
   * @returns {Promise<Object>} User statistics
   */
  static async getUserStats() {
    try {
      const [stats] = await sequelize.query(`
        SELECT 
          COUNT(*) as total_users,
          COUNT(CASE WHEN role = 'admin' THEN 1 END) as admin_users,
          COUNT(CASE WHEN role = 'staff' THEN 1 END) as staff_users,
          COUNT(CASE WHEN role = 'customer' THEN 1 END) as customer_users,
          COUNT(CASE WHEN created_at >= DATE_SUB(NOW(), INTERVAL 30 DAY) THEN 1 END) as new_users_30d
        FROM users
      `);

      return {
        success: true,
        data: {
          total_users: stats[0].total_users,
          admin_users: stats[0].admin_users,
          staff_users: stats[0].staff_users,
          customer_users: stats[0].customer_users,
          new_users_30d: stats[0].new_users_30d
        }
      };
    } catch (error) {
      throw new Error(`Failed to get user stats: ${error.message}`);
    }
  }

  /**
   * Generate unique user ID
   * @param {string} role - User role
   * @returns {Promise<string>} Generated user ID
   */
  static async generateUserId(role) {
    try {
      const prefix = role === 'admin' ? 'ADM' : 
                   role === 'staff' ? 'STF' : 'USR';
      
      const timestamp = Date.now().toString().slice(-6);
      const random = Math.floor(Math.random() * 1000).toString().padStart(3, '0');
      
      // Check for uniqueness
      let isUnique = false;
      let attempts = 0;
      
      while (!isUnique && attempts < 10) {
        const candidateId = `${prefix}${timestamp}${random}`;
        const existingUser = await User.findOne({
          where: { user_id: candidateId }
        });
        
        if (!existingUser) {
          isUnique = true;
        }
        
        attempts++;
      }

      return isUnique ? candidateId : `${prefix}${timestamp}${attempts}`;
    } catch (error) {
      const fallbackPrefix = role === 'admin' ? 'ADM' : 
                            role === 'staff' ? 'STF' : 'USR';
      return `${fallbackPrefix}${Date.now()}${Math.floor(Math.random() * 1000)}`;
    }
  }

  /**
   * Validate user permissions
   * @param {number} userId - User ID
   * @param {string} requiredRole - Required role
   * @returns {Promise<Object>} Permission validation
   */
  static async validateUserPermissions(userId, requiredRole) {
    try {
      const user = await User.findByPk(userId);
      
      if (!user) {
        throw new Error('User not found');
      }

      // Check if user is active - removed as is_active field doesn't exist
      // if (!user.is_active) {
      //   throw new Error('User account is deactivated');
      // }

      // Role hierarchy: admin > staff > customer
      const roleHierarchy = { admin: 3, staff: 2, customer: 1 };
      const userLevel = roleHierarchy[user.role] || 0;
      const requiredLevel = roleHierarchy[requiredRole] || 0;

      const hasPermission = userLevel >= requiredLevel;

      return {
        success: true,
        data: {
          user_id: user.user_id,
          user_role: user.role,
          required_role: requiredRole,
          has_permission: hasPermission,
          role_level: userLevel,
          required_level: requiredLevel
        }
      };
    } catch (error) {
      throw new Error(`Failed to validate permissions: ${error.message}`);
    }
  }
}

module.exports = UserCRUDService;
