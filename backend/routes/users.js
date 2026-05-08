const express = require('express');
const bcrypt = require('bcryptjs');
const Joi = require('joi');
const { Op } = require('sequelize');
const { User, Order, UserAnalytics } = require('../models');
const { authenticateToken, authorizeRole, isSuperAdmin } = require('../middleware/auth');

const router = express.Router();

// Validation schemas
const createUserSchema = Joi.object({
  name: Joi.string().min(2).required(),
  email: Joi.string().email().optional().allow('', null),
  phone: Joi.string().optional().allow('', null),
  role: Joi.string().valid('customer', 'admin', 'staff').required(),
  user_id: Joi.string().optional().allow('', null),
  password: Joi.string().min(1).required()
});

const updateUserSchema = Joi.object({
  name: Joi.string().min(2).optional(),
  email: Joi.string().email().optional(),
  phone: Joi.string().optional(),
  role: Joi.string().valid('customer', 'admin', 'staff').optional()
});

const changePasswordSchema = Joi.object({
  current_password: Joi.string().required(),
  new_password: Joi.string().min(6).required()
});

// Create user (admin/staff only)
router.post('/', authenticateToken, authorizeRole('admin', 'staff'), async (req, res) => {
  try {
    const { error } = createUserSchema.validate(req.body);
    if (error) {
      return res.status(400).json({ error: error.details[0].message });
    }

    const { name, email, phone, role, user_id, password } = req.body;

    if (user_id) {
      const existingId = await User.findOne({ where: { user_id } });
      if (existingId) {
        return res.status(400).json({ error: 'Staff ID already exists' });
      }
    }

    if (email) {
      const existingEmail = await User.findOne({ where: { email } });
      if (existingEmail) {
        return res.status(400).json({ error: 'Email already registered' });
      }
    }

    const password_hash = await bcrypt.hash(password, 12);

    const userData = { name, role, password_hash };
    if (user_id) userData.user_id = user_id;
    if (email) userData.email = email;
    if (phone) userData.phone = phone;

    const user = await User.create(userData);

    res.status(201).json({ message: 'User created successfully', user });
  } catch (error) {
    console.error('Create user error:', error);
    if (error.name === 'SequelizeUniqueConstraintError') {
      return res.status(400).json({ error: 'Staff ID or email already exists' });
    }
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get all users (admin/staff only)
router.get('/', authenticateToken, authorizeRole('admin', 'staff'), async (req, res) => {
  try {
    const { page = 1, limit = 20, role, search } = req.query;
    
    const where = {};
    if (role) where.role = role;
    if (search) {
      where[Op.or] = [
        { name: { [Op.like]: `%${search}%` } },
        { email: { [Op.like]: `%${search}%` } },
        { user_id: { [Op.like]: `%${search}%` } }
      ];
    }

    const offset = (page - 1) * limit;

    const { count, rows: users } = await User.findAndCountAll({
      where,
      attributes: { exclude: ['password_hash'] },
      limit: parseInt(limit),
      offset: parseInt(offset),
      order: [['created_at', 'DESC']]
    });

    res.json({
      users,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: count,
        pages: Math.ceil(count / limit)
      }
    });
  } catch (error) {
    console.error('Get users error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get user statistics — must be defined BEFORE /:id to avoid route conflict
router.get('/stats/overview', authenticateToken, authorizeRole('admin', 'staff'), async (req, res) => {
  try {
    const totalUsers = await User.count();
    const customers = await User.count({ where: { role: 'customer' } });
    const staff = await User.count({ where: { role: 'staff' } });
    const admins = await User.count({ where: { role: 'admin' } });

    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const newUsers = await User.count({
      where: { created_at: { [Op.gte]: thirtyDaysAgo } }
    });

    const activeUsers = await User.count({
      distinct: true,
      col: 'id',
      include: [{
        model: Order,
        where: {
          created_at: { [Op.gte]: thirtyDaysAgo },
          status: 'completed'
        }
      }]
    });

    res.json({
      total_users: totalUsers,
      customers,
      staff,
      admins,
      new_users_last_30_days: newUsers,
      active_users_last_30_days: activeUsers
    });
  } catch (error) {
    console.error('Get user stats error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get user by ID (admin/staff only or own profile)
router.get('/:id', authenticateToken, async (req, res) => {
  try {
    const userId = parseInt(req.params.id);
    
    // Check if user is requesting their own profile or is admin/staff
    if (userId !== req.user.id && !['admin', 'staff'].includes(req.user.role)) {
      return res.status(403).json({ error: 'Access denied' });
    }

    const user = await User.findByPk(userId, {
      attributes: { exclude: ['password_hash'] },
      include: [
        {
          model: Order,
          attributes: ['id', 'order_number', 'total_amount', 'status', 'created_at'],
          limit: 5,
          order: [['created_at', 'DESC']]
        }
      ]
    });

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    res.json({ user });
  } catch (error) {
    console.error('Get user error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update user (admin/staff only or own profile)
router.put('/:id', authenticateToken, async (req, res) => {
  try {
    const userId = parseInt(req.params.id);
    
    // Check if user is updating their own profile or is admin/staff
    if (userId !== req.user.id && !['admin', 'staff'].includes(req.user.role)) {
      return res.status(403).json({ error: 'Access denied' });
    }

    const { error } = updateUserSchema.validate(req.body);
    if (error) {
      return res.status(400).json({ error: error.details[0].message });
    }

    const user = await User.findByPk(userId);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Only admins can change roles
    if (req.body.role && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Only admins can change user roles' });
    }

    await user.update(req.body);

    res.json({
      message: 'User updated successfully',
      user
    });
  } catch (error) {
    console.error('Update user error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Change password
router.post('/change-password', authenticateToken, async (req, res) => {
  try {
    const { error } = changePasswordSchema.validate(req.body);
    if (error) {
      return res.status(400).json({ error: error.details[0].message });
    }

    const { current_password, new_password } = req.body;

    const user = await User.findByPk(req.user.id);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    const isValidPassword = await user.validatePassword(current_password);
    if (!isValidPassword) {
      return res.status(401).json({ error: 'Current password is incorrect' });
    }

    const password_hash = await bcrypt.hash(new_password, 12);
    await user.update({ password_hash });

    res.json({ message: 'Password changed successfully' });
  } catch (error) {
    console.error('Change password error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update admin permissions (super admin only)
router.put('/:id/permissions', authenticateToken, async (req, res) => {
  try {
    if (!isSuperAdmin(req.user)) {
      return res.status(403).json({ error: 'Only super admins can manage permissions' });
    }

    const userId = parseInt(req.params.id);
    if (userId === req.user.id) {
      return res.status(400).json({ error: 'Cannot modify your own permissions' });
    }

    const user = await User.findByPk(userId);
    if (!user) return res.status(404).json({ error: 'User not found' });
    if (user.role !== 'admin') {
      return res.status(400).json({ error: 'Permissions can only be set for admin users' });
    }

    // null = grant full access; object = restricted permissions
    const { permissions } = req.body;
    await user.update({ permissions: permissions ?? null });

    res.json({
      message: 'Permissions updated successfully',
      user: { id: user.id, name: user.name, role: user.role, permissions: user.permissions }
    });
  } catch (error) {
    console.error('Update permissions error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Reset user password (admin only — no current password required)
router.put('/:id/reset-password', authenticateToken, authorizeRole('admin'), async (req, res) => {
  try {
    const userId = parseInt(req.params.id);
    const { new_password } = req.body;

    if (!new_password || new_password.length < 1) {
      return res.status(400).json({ error: 'New password is required' });
    }

    const user = await User.findByPk(userId);
    if (!user) return res.status(404).json({ error: 'User not found' });

    const password_hash = await bcrypt.hash(new_password, 12);
    await user.update({ password_hash });

    res.json({ message: `Password reset successfully for ${user.name}` });
  } catch (error) {
    console.error('Reset password error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Delete user (admin only)
router.delete('/:id', authenticateToken, authorizeRole('admin'), async (req, res) => {
  try {
    const userId = parseInt(req.params.id);
    
    if (userId === req.user.id) {
      return res.status(400).json({ error: 'Cannot delete your own account' });
    }

    const user = await User.findByPk(userId);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    await user.destroy();

    res.json({ message: 'User deleted successfully' });
  } catch (error) {
    console.error('Delete user error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});


module.exports = router;
