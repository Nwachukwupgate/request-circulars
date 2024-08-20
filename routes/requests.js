const express = require('express');
const multer = require('../middleware/multer');
const {
  createRequest,
  getAllRequests,
  getRequestById,
  updateRequestStatus,
  deleteRequest,
} = require('../controllers/requestController');

const authMiddleware = require('../middleware/auth');
const router = express.Router();

router.post('/', authMiddleware, multer.single('image'), createRequest);
router.get('/', authMiddleware, getAllRequests);
router.get('/:id', authMiddleware, getRequestById);
router.patch('/:id/status', authMiddleware, updateRequestStatus);
router.delete('/:id', authMiddleware, deleteRequest);

module.exports = router;
