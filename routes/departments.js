const express = require('express');
const {
  createDepartment,
  getAllDepartments,
  getDepartmentById,
  deleteDepartment,
} = require('../controllers/departmentController');
const authMiddleware = require('../middleware/auth');
const router = express.Router();

router.post('/', authMiddleware, createDepartment);
router.get('/', authMiddleware, getAllDepartments);
router.get('/:id', authMiddleware, getDepartmentById);
router.delete('/:id', authMiddleware, deleteDepartment);

module.exports = router;
