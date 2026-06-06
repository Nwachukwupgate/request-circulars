const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const { User, RefreshToken, Role, Department, Company } = require('../models');
const { buildSubscriptionPayload } = require('../utils/subscriptionAccess');
require('dotenv').config();
const transporter = require('../config/emailConfig');
const { Op } = require('sequelize');

// Token configuration
const ACCESS_TOKEN_EXPIRY = '15m'; // 15 minutes
const REFRESH_TOKEN_EXPIRY_DAYS = 7; // 7 days

// Generate access token
const generateAccessToken = (user) => {
  return jwt.sign(
    { 
      id: user.id, 
      email: user.email,
      type: 'access'
    },
    process.env.JWT_SECRET,
    { expiresIn: ACCESS_TOKEN_EXPIRY }
  );
};

// Generate refresh token
const generateRefreshToken = async (userId, userAgent, ipAddress) => {
  // Generate a secure random token
  const token = crypto.randomBytes(64).toString('hex');
  
  // Calculate expiry date
  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + REFRESH_TOKEN_EXPIRY_DAYS);
  
  // Save to database
  const refreshToken = await RefreshToken.create({
    token,
    userId,
    expiresAt,
    userAgent,
    ipAddress
  });
  
  return refreshToken.token;
};

// Clean up expired tokens for a user
const cleanupExpiredTokens = async (userId) => {
  await RefreshToken.destroy({
    where: {
      userId,
      [Op.or]: [
        { expiresAt: { [Op.lt]: new Date() } },
        { isRevoked: true }
      ]
    }
  });
};

exports.login = async (req, res) => {
  const { email, password } = req.body;
  const userAgent = req.headers['user-agent'] || 'Unknown';
  const ipAddress = req.ip || req.connection.remoteAddress;

  // Check if email and password are provided
  if (!email || !password) {
    return res.status(400).json({ message: 'Email and password are required' });
  }

  try {
    // Find the user by email with role and department
    const user = await User.findOne({ 
      where: { email },
      include: [
        { model: Role, as: 'role', attributes: ['id', 'name'] },
        { model: Department, as: 'department', attributes: ['id', 'name'] },
        {
          model: Company,
          as: 'company',
          attributes: [
            'id', 'name', 'slug', 'country', 'subscriptionPlan', 'subscriptionStatus',
            'trialEndDate', 'subscriptionEndDate', 'billingCycle', 'billingType', 'currency',
            'lifetimeOfferEnabled', 'lifetimePurchasedAt', 'settings',
          ],
        },
      ]
    });
    
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    // Compare provided password with the stored hash
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(400).json({ message: 'Invalid credentials' });
    }

    // Clean up old expired tokens
    await cleanupExpiredTokens(user.id);

    // Generate tokens
    const accessToken = generateAccessToken(user);
    const refreshToken = await generateRefreshToken(user.id, userAgent, ipAddress);

    // Update last active timestamp
    await user.update({ lastActiveAt: new Date() });

    const subscription = buildSubscriptionPayload(user.company);

    // Respond with tokens and user info
    res.json({ 
      accessToken,
      refreshToken,
      expiresIn: 15 * 60, // 15 minutes in seconds
      user: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        surname: user.surname,
        companyId: user.companyId,
        isCompanyAdmin: user.isCompanyAdmin,
        role: user.role,
        department: user.department,
        profileImage: user.profileImage,
        company: subscription.company,
      },
      subscription,
      message: 'Login Successful!' 
    });
  } catch (error) {
    console.error('Error during login:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// Refresh access token
exports.refreshToken = async (req, res) => {
  const { refreshToken } = req.body;
  const userAgent = req.headers['user-agent'] || 'Unknown';
  const ipAddress = req.ip || req.connection.remoteAddress;

  if (!refreshToken) {
    return res.status(400).json({ message: 'Refresh token is required' });
  }

  try {
    // Find the refresh token in database
    const storedToken = await RefreshToken.findOne({
      where: { token: refreshToken },
      include: [{ 
        model: User, 
        as: 'user',
        include: [
          { model: Role, as: 'role', attributes: ['id', 'name'] },
          { model: Department, as: 'department', attributes: ['id', 'name'] }
        ]
      }]
    });

    if (!storedToken) {
      return res.status(401).json({ message: 'Invalid refresh token' });
    }

    // Check if token is revoked
    if (storedToken.isRevoked) {
      return res.status(401).json({ message: 'Token has been revoked' });
    }

    // Check if token is expired
    if (storedToken.isExpired()) {
      // Delete expired token
      await storedToken.destroy();
      return res.status(401).json({ message: 'Refresh token has expired' });
    }

    const user = storedToken.user;

    // Generate new access token
    const newAccessToken = generateAccessToken(user);

    // Optionally rotate refresh token for better security
    // Delete old token and create new one
    await storedToken.destroy();
    const newRefreshToken = await generateRefreshToken(user.id, userAgent, ipAddress);

    // Update last used timestamp
    await user.update({ lastActiveAt: new Date() });

    res.json({
      accessToken: newAccessToken,
      refreshToken: newRefreshToken,
      expiresIn: 15 * 60,
      user: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        surname: user.surname,
        role: user.role,
        department: user.department,
        profileImage: user.profileImage
      }
    });
  } catch (error) {
    console.error('Error refreshing token:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// Logout - revoke refresh token
exports.logout = async (req, res) => {
  const { refreshToken } = req.body;

  if (!refreshToken) {
    return res.status(400).json({ message: 'Refresh token is required' });
  }

  try {
    // Find and delete the refresh token
    const deleted = await RefreshToken.destroy({
      where: { token: refreshToken }
    });

    if (deleted === 0) {
      return res.status(404).json({ message: 'Token not found' });
    }

    res.json({ message: 'Logged out successfully' });
  } catch (error) {
    console.error('Error during logout:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// Logout from all devices - revoke all refresh tokens for a user
exports.logoutAll = async (req, res) => {
  try {
    const userId = req.user.id;

    // Delete all refresh tokens for this user
    await RefreshToken.destroy({
      where: { userId }
    });

    res.json({ message: 'Logged out from all devices successfully' });
  } catch (error) {
    console.error('Error during logout all:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// Get active sessions
exports.getActiveSessions = async (req, res) => {
  try {
    const userId = req.user.id;

    const sessions = await RefreshToken.findAll({
      where: { 
        userId,
        isRevoked: false,
        expiresAt: { [Op.gt]: new Date() }
      },
      attributes: ['id', 'userAgent', 'ipAddress', 'createdAt', 'lastUsedAt'],
      order: [['lastUsedAt', 'DESC']]
    });

    res.json({ sessions });
  } catch (error) {
    console.error('Error fetching sessions:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// Revoke a specific session
exports.revokeSession = async (req, res) => {
  try {
    const userId = req.user.id;
    const { sessionId } = req.params;

    const session = await RefreshToken.findOne({
      where: { id: sessionId, userId }
    });

    if (!session) {
      return res.status(404).json({ message: 'Session not found' });
    }

    await session.update({ isRevoked: true });

    res.json({ message: 'Session revoked successfully' });
  } catch (error) {
    console.error('Error revoking session:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// Verify token validity (for frontend to check)
exports.verifyToken = async (req, res) => {
  try {
    // If we reach here, token is valid (middleware already verified)
    const user = req.user;
    
    res.json({
      valid: true,
      user: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        surname: user.surname,
        role: user.role,
        department: user.department
      }
    });
  } catch (error) {
    console.error('Error verifying token:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// Request password reset
exports.requestPasswordReset = async (req, res) => {
  const { email } = req.body;

  try {
    const user = await User.findOne({ where: { email } });

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    // Generate a reset token (JWT with short expiry)
    const resetToken = jwt.sign(
      { email: user.email, type: 'password_reset' }, 
      process.env.JWT_SECRET, 
      { expiresIn: '1h' }
    );

    const resetUrl = `${process.env.FRONTEND_URL || 'https://circula-request-dmsu.vercel.app'}/change-password?token=${resetToken}`;
    
    const mailOptions = {
      from: 'demorequest@zohomail.com',
      to: email,
      subject: 'Password Reset Request',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #333;">Password Reset Request</h2>
          <p>You requested a password reset for your Internalops Pro account.</p>
          <p>Click the button below to reset your password:</p>
          <a href="${resetUrl}" style="display: inline-block; padding: 12px 24px; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; text-decoration: none; border-radius: 8px; margin: 16px 0;">
            Reset Password
          </a>
          <p style="color: #666; font-size: 14px;">This link will expire in 1 hour.</p>
          <p style="color: #666; font-size: 14px;">If you did not request this, please ignore this email.</p>
        </div>
      `,
    };

    await transporter.sendMail(mailOptions);

    res.status(200).json({ message: 'Password reset email sent' });
  } catch (error) {
    console.error('Error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

exports.resetPassword = async (req, res) => {
  const { token, newPassword } = req.body;

  try {
    // Verify the token
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // Check token type
    if (decoded.type !== 'password_reset') {
      return res.status(400).json({ message: 'Invalid reset token' });
    }

    const user = await User.findOne({ where: { email: decoded.email } });

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    // Hash the new password
    const hashedPassword = await bcrypt.hash(newPassword, 10);

    // Update the password
    await user.update({ password: hashedPassword });

    // Revoke all refresh tokens for security
    await RefreshToken.destroy({ where: { userId: user.id } });

    res.status(200).json({ message: 'Password reset successfully' });
  } catch (error) {
    console.error('Error:', error);
    if (error.name === 'TokenExpiredError') {
      return res.status(400).json({ message: 'Reset token has expired' });
    }
    if (error.name === 'JsonWebTokenError') {
      return res.status(400).json({ message: 'Invalid reset token' });
    }
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};
