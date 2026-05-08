const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const Joi = require('joi');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { Sequelize } = require('sequelize');
const { User } = require('../models');
const { authenticateToken } = require('../middleware/auth');

// Avatar upload config
const avatarStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = path.join(__dirname, '../uploads/avatars');
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    cb(null, `avatar-${req.user?.id || 'tmp'}-${Date.now()}${path.extname(file.originalname)}`);
  }
});
const uploadAvatar = multer({
  storage: avatarStorage,
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (/jpeg|jpg|png|gif|webp/.test(file.mimetype)) cb(null, true);
    else cb(new Error('Only image files are allowed'));
  }
});

const router = express.Router();

// Validation schemas
const loginSchema = Joi.object({
  user_id: Joi.string().required(),
  password: Joi.string().min(6).required()
});

const registerSchema = Joi.object({
  name: Joi.string().min(2).required(),
  email: Joi.string().email().required(),
  phone: Joi.string().optional(),
  password: Joi.string().min(6).required(),
  role: Joi.string().valid('customer', 'admin', 'staff').default('customer')
});

const serializeUser = (u) => ({
  id: u.id,
  user_id: u.user_id,
  name: u.name,
  email: u.email,
  phone: u.phone,
  role: u.role,
  permissions: u.permissions,
  photo: u.photo,
  bank_account: u.bank_account,
  mobile_payment: u.mobile_payment,
  created_at: u.created_at
});

// Login endpoint
router.post('/login', async (req, res) => {
  try {
    const { error } = loginSchema.validate(req.body);
    if (error) {
      return res.status(400).json({ error: error.details[0].message });
    }

    const { user_id, password } = req.body;

    const user = await User.findOne({ where: { user_id } });
    if (!user) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const isValidPassword = await user.validatePassword(password);
    if (!isValidPassword) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const token = jwt.sign(
      { userId: user.id, user_id: user.user_id, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '24h' }
    );

    res.json({ message: 'Login successful', token, user: serializeUser(user) });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Register endpoint
router.post('/register', async (req, res) => {
  try {
    const { error } = registerSchema.validate(req.body);
    if (error) {
      return res.status(400).json({ error: error.details[0].message });
    }

    const { name, email, phone, password, role } = req.body;

    // Check if user already exists
    const existingUser = await User.findOne({ 
      where: { 
        [Sequelize.Op.or]: [{ email }, { user_id: email }] 
      } 
    });

    if (existingUser) {
      return res.status(400).json({ error: 'User already exists' });
    }

    // Hash password
    const password_hash = await bcrypt.hash(password, 12);

    // Create user
    const user = await User.create({
      name,
      email,
      phone,
      password_hash,
      role,
      user_id: email.toUpperCase().replace(/[^A-Z0-9]/g, '').substring(0, 20)
    });

    const token = jwt.sign(
      { userId: user.id, user_id: user.user_id, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '24h' }
    );

    res.status(201).json({ message: 'Registration successful', token, user: serializeUser(user) });
  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get current user profile
router.get('/profile', authenticateToken, async (req, res) => {
  try {
    res.json({ user: serializeUser(req.user) });
  } catch (error) {
    console.error('Profile error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update own profile
router.put('/profile', authenticateToken, uploadAvatar.single('photo'), async (req, res) => {
  try {
    const { name, email, phone, bank_account, mobile_payment, remove_photo } = req.body;
    const updates = {};

    if (name && name.trim()) updates.name = name.trim();
    if (email !== undefined) updates.email = email || null;
    if (phone !== undefined) updates.phone = phone || null;
    if (bank_account !== undefined) updates.bank_account = bank_account || null;
    if (mobile_payment !== undefined) updates.mobile_payment = mobile_payment || null;

    if (req.file) {
      // Delete old avatar if it exists
      if (req.user.photo) {
        const oldPath = path.join(__dirname, '../', req.user.photo);
        if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
      }
      updates.photo = `/uploads/avatars/${req.file.filename}`;
    } else if (remove_photo === 'true' || remove_photo === true) {
      if (req.user.photo) {
        const oldPath = path.join(__dirname, '../', req.user.photo);
        if (fs.existsSync(oldPath)) try { fs.unlinkSync(oldPath); } catch (_) {}
      }
      updates.photo = null;
    }

    if (email && email !== req.user.email) {
      const existing = await User.findOne({ where: { email } });
      if (existing && existing.id !== req.user.id) {
        return res.status(400).json({ error: 'Email already in use' });
      }
    }

    await req.user.update(updates);
    const fresh = await User.findByPk(req.user.id);
    res.json({ message: 'Profile updated successfully', user: serializeUser(fresh) });
  } catch (error) {
    console.error('Update profile error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});


module.exports = router;
