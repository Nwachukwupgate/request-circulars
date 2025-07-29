const express = require('express');
const { registerUser, getUserDetails, getAllEmployees, getEveryEmployee, getAccessibleUsers } = require('../controllers/userController');
const authMiddleware = require('../middleware/auth');
const router = express.Router();

router.post('/register', authMiddleware, registerUser);
router.get('/profile', authMiddleware, getUserDetails);
router.get('/', authMiddleware, getAllEmployees);
router.get('/employees', authMiddleware, getEveryEmployee);
router.get('/accessible-users', authMiddleware, getAccessibleUsers);

module.exports = router;
