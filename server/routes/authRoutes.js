const express = require('express');
const router = express.Router();
const User = require('../models/User');

// Simple JWT token generation (in production, use proper JWT library)
const generateToken = (userId) => {
    const payload = JSON.stringify({ userId, iat: Date.now() });
    return Buffer.from(payload).toString('base64');
};

/**
 * POST /api/auth/register
 * Register a new user
 */
router.post('/register', async (req, res) => {
    try {
        let { email, username, password } = req.body;

        // Trim and normalize inputs
        email = email ? email.trim().toLowerCase() : '';
        username = username ? username.trim() : '';
        password = password ? password.trim() : '';

        if (!email || !username || !password) {
            return res.status(400).json({ error: 'Please provide email, username, and password' });
        }

        // Check if user already exists
        const existingUser = await User.findOne({ email });
        if (existingUser) {
            return res.status(400).json({ error: 'User already exists' });
        }

        // Create new user with starting balance
        const user = await User.create({
            email,
            username,
            password, // In production, hash this!
            balance: 100000 // Starting balance
        });

        const token = generateToken(user._id);

        res.status(201).json({
            token,
            user: {
                _id: user._id,
                email: user.email,
                username: user.username,
                role: user.role,
                balance: user.balance
            }
        });
    } catch (err) {
        console.error('Registration error:', err);
        res.status(500).json({ error: err.message });
    }
});

/**
 * POST /api/auth/login
 * Login an existing user
 */
router.post('/login', async (req, res) => {
    try {
        let { email, password } = req.body;

        // Trim and normalize inputs
        email = email ? email.trim().toLowerCase() : '';
        password = password ? password.trim() : '';

        if (!email || !password) {
            return res.status(400).json({ error: 'Please provide email and password' });
        }

        // Find user by email
        const user = await User.findOne({ email });
        if (!user) {
            return res.status(401).json({ error: 'Invalid email or password' });
        }

        // Check password (in production, use bcrypt!)
        if (user.password !== password) {
            return res.status(401).json({ error: 'Invalid email or password' });
        }

        const token = generateToken(user._id);

        res.json({
            token,
            user: {
                _id: user._id,
                email: user.email,
                username: user.username,
                role: user.role,
                balance: user.balance
            }
        });
    } catch (err) {
        console.error('Login error:', err);
        res.status(500).json({ error: err.message });
    }
});

/**
 * POST /api/auth/demo-login
 * Quick demo login
 */
router.post('/demo-login', async (req, res) => {
    try {
        // Create or find demo user
        let user = await User.findOne({ email: 'demo@example.com' });
        
        if (!user) {
            user = await User.create({
                email: 'demo@example.com',
                username: 'Demo Trader',
                password: 'demo123',
                balance: 500000
            });
        }

        const token = generateToken(user._id);

        res.json({
            token,
            user: {
                _id: user._id,
                email: user.email,
                username: user.username,
                role: user.role,
                balance: user.balance
            }
        });
    } catch (err) {
        console.error('Demo login error:', err);
        res.status(500).json({ error: err.message });
    }
});

/**
 * POST /api/auth/verify
 * Verify token validity
 */
router.post('/verify', (req, res) => {
    try {
        const token = req.headers.authorization?.split(' ')[1];
        
        if (!token) {
            return res.status(401).json({ error: 'No token provided' });
        }

        // Decode token (simple base64 decoding)
        const decoded = JSON.parse(Buffer.from(token, 'base64').toString());
        
        // Check if token is too old (older than 24 hours)
        const tokenAge = Date.now() - decoded.iat;
        if (tokenAge > 24 * 60 * 60 * 1000) {
            return res.status(401).json({ error: 'Token expired' });
        }

        res.json({ valid: true, userId: decoded.userId });
    } catch (err) {
        res.status(401).json({ error: 'Invalid token' });
    }
});

module.exports = router;
