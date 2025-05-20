const express = require('express');
const {
  createCircular,
  getAllCirculars,
  getCircularById,
  deleteCircular,
  getUserCirculars,
  createResponse,
  getCircularResponses
} = require('../controllers/circularController');
const authMiddleware = require('../middleware/auth');
const router = express.Router();

router.post('/', authMiddleware, createCircular);
router.post('/circular-response', authMiddleware, createResponse)
router.get('/', authMiddleware, getAllCirculars);
router.get('/my-circulars', authMiddleware, getUserCirculars);
router.get('/:id', authMiddleware, getCircularById);
router.get('/response/:id', authMiddleware, getCircularResponses);
router.delete('/:id', authMiddleware, deleteCircular);


module.exports = router;
