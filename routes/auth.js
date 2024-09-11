const express = require('express');
const { login, requestPasswordReset, resetPassword } = require('../controllers/authController');
const router = express.Router();

router.post('/login', login);
router.post('/reqPasswordReset', requestPasswordReset);
router.post('/resetPassword', resetPassword);

module.exports = router;
