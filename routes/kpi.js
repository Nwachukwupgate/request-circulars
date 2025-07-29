const express = require('express');
const multer = require('../middleware/multer');
const upload = require('../middleware/multer')
const { createTemplate, getKpiTemplates, updateTemplate, deleteTemplate, listKpiTemplates, assignKPI, getKPIDetailById, getDashboardSummary } = require('../controllers/kpiController');

const authMiddleware = require('../middleware/auth');
const router = express.Router();

router.post('/', authMiddleware, createTemplate);
router.get('/filterby', authMiddleware, getKpiTemplates);
router.put('/:id', authMiddleware, updateTemplate);
router.delete('/:id', authMiddleware, deleteTemplate);
router.get('/', authMiddleware, listKpiTemplates);
router.post('/assign', authMiddleware, assignKPI);
router.get('/:id', authMiddleware, getKPIDetailById);
router.get('/dashboard', authMiddleware, getDashboardSummary);

module.exports = router;