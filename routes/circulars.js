const express = require('express');
const {
  createCircular,
  getAllCirculars,
  getCircularById,
  deleteCircular,
} = require('../controllers/circularController');
const authMiddleware = require('../middleware/auth');
const router = express.Router();

router.post('/', authMiddleware, createCircular);
router.get('/', authMiddleware, getAllCirculars);
router.get('/:id', authMiddleware, getCircularById);
router.delete('/:id', authMiddleware, deleteCircular);

module.exports = router;
