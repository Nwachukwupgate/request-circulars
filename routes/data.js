const express = require('express');
const router = express.Router();
const { getData } = require('../controllers/dataController');
const authMiddleware = require('../middleware/auth');

router.get('/stats', authMiddleware, getData);

module.exports = router;
