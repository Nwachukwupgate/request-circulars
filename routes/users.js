const express = require('express');
const { registerUser, getUserDetails } = require('../controllers/userController');
const authMiddleware = require('../middleware/auth');
const router = express.Router();

router.post('/register', authMiddleware, registerUser);
router.get('/user', authMiddleware, getUserDetails);

module.exports = router;
