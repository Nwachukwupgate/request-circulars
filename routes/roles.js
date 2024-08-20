const express = require('express');
const {
  createRole,
  getAllRoles,
  getRoleById,
  deleteRole,
} = require('../controllers/roleController');
const authMiddleware = require('../middleware/auth');
const router = express.Router();

router.post('/', authMiddleware, createRole);
router.get('/', authMiddleware, getAllRoles);
router.get('/:id', authMiddleware, getRoleById);
router.delete('/:id', authMiddleware, deleteRole);

module.exports = router;
