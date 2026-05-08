const express = require('express');
const UserCRUDService = require('../services/userCRUDService');
const router = express.Router();

/**
 * User CRUD Routes - Complete user management with role-based access
 * ERP standard functionality with role management
 */

// Create new user
router.post('/', async (req, res) => {
  try {
    const result = await UserCRUDService.createUser(req.body);
    
    res.status(201).json({
      success: true,
      data: result.data,
      message: result.message
    });
  } catch (error) {
    console.error('Create user error:', error);
    res.status(400).json({ error: error.message });
  }
});

// Get all users with filtering and pagination
router.get('/', async (req, res) => {
  try {
    const result = await UserCRUDService.getAllUsers(req.query);
    
    res.json({
      success: true,
      data: result.data,
      pagination: result.pagination
    });
  } catch (error) {
    console.error('Get users error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Get user by ID
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const result = await UserCRUDService.getUserById(parseInt(id));
    
    res.json({
      success: true,
      data: result.data
    });
  } catch (error) {
    console.error('Get user error:', error);
    res.status(404).json({ error: error.message });
  }
});

// Update user
router.put('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const result = await UserCRUDService.updateUser(parseInt(id), req.body);
    
    res.json({
      success: true,
      data: result.data,
      message: result.message
    });
  } catch (error) {
    console.error('Update user error:', error);
    res.status(400).json({ error: error.message });
  }
});

// Delete user (soft delete)
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const result = await UserCRUDService.deleteUser(parseInt(id));
    
    res.json({
      success: true,
      message: result.message
    });
  } catch (error) {
    console.error('Delete user error:', error);
    res.status(400).json({ error: error.message });
  }
});

// Restore deleted user
router.post('/:id/restore', async (req, res) => {
  try {
    const { id } = req.params;
    const result = await UserCRUDService.restoreUser(parseInt(id));
    
    res.json({
      success: true,
      data: result.data,
      message: result.message
    });
  } catch (error) {
    console.error('Restore user error:', error);
    res.status(400).json({ error: error.message });
  }
});

// Change user password
router.put('/:id/change-password', async (req, res) => {
  try {
    const { id } = req.params;
    const { current_password, new_password } = req.body;
    const result = await UserCRUDService.changePassword(parseInt(id), current_password, new_password);
    
    res.json({
      success: true,
      message: result.message
    });
  } catch (error) {
    console.error('Change password error:', error);
    res.status(400).json({ error: error.message });
  }
});

// Toggle user status
router.put('/:id/toggle-status', async (req, res) => {
  try {
    const { id } = req.params;
    const result = await UserCRUDService.toggleUserStatus(parseInt(id));
    
    res.json({
      success: true,
      data: result.data,
      message: result.message
    });
  } catch (error) {
    console.error('Toggle user status error:', error);
    res.status(400).json({ error: error.message });
  }
});

// Get user statistics
router.get('/stats', async (req, res) => {
  try {
    const result = await UserCRUDService.getUserStats();
    
    res.json({
      success: true,
      data: result.data
    });
  } catch (error) {
    console.error('Get user stats error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Validate user permissions
router.get('/:id/permissions/:requiredRole', async (req, res) => {
  try {
    const { id, requiredRole } = req.params;
    const result = await UserCRUDService.validateUserPermissions(parseInt(id), requiredRole);
    
    res.json({
      success: true,
      data: result.data
    });
  } catch (error) {
    console.error('Validate permissions error:', error);
    res.status(400).json({ error: error.message });
  }
});

module.exports = router;
