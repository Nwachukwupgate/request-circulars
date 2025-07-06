const express = require('express');
const { registerUser, getUserDetails, getAllEmployees, getEveryEmployee } = require('../controllers/userController');
const authMiddleware = require('../middleware/auth');
const router = express.Router();

router.post('/register', authMiddleware, registerUser);
router.get('/profile', authMiddleware, getUserDetails);
router.get('/', authMiddleware, getAllEmployees);
router.get('/employees', authMiddleware, getEveryEmployee);

module.exports = router;
