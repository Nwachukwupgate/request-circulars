const express = require('express');
const { 
  login, 
  refreshToken,
  logout,
  logoutAll,
  getActiveSessions,
  revokeSession,
  verifyToken,
  requestPasswordReset, 
  resetPassword 
} = require('../controllers/authController');
const authMiddleware = require('../middleware/auth');
const router = express.Router();

// Public routes
router.post('/login', login);
router.post('/refresh-token', refreshToken);
router.post('/logout', logout);
router.post('/reqPasswordReset', requestPasswordReset);
router.post('/resetPassword', resetPassword);

// Protected routes (require valid access token)
router.post('/logout-all', authMiddleware, logoutAll);
router.get('/sessions', authMiddleware, getActiveSessions);
router.delete('/sessions/:sessionId', authMiddleware, revokeSession);
router.get('/verify', authMiddleware, verifyToken);

module.exports = router;
