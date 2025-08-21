const express = require('express');
const multer = require('../middleware/multer');
const upload = require('../middleware/multer')
const { createTemplate, getKpiTemplates, updateTemplate, deleteTemplate, listKpiTemplates, assignKPI, getKPIDetailById, getDashboardSummary, getUsersKpi, getKpiDetails, getMyKpis, getMyKpiDetails } = require('../controllers/kpiController');

const authMiddleware = require('../middleware/auth');
const router = express.Router();

router.post('/', authMiddleware, createTemplate);
router.get('/filterby', authMiddleware, getKpiTemplates);
router.put('/:id', authMiddleware, updateTemplate);
router.delete('/:id', authMiddleware, deleteTemplate);
router.get('/', authMiddleware, listKpiTemplates);
router.post('/assign', authMiddleware, assignKPI);
router.get('/:id', authMiddleware, getKPIDetailById);
router.get('/dashboard/details', authMiddleware, getDashboardSummary);
router.get('/kpis/:id', authMiddleware, getUsersKpi);
router.get('/my/kpis', authMiddleware, getMyKpis);
router.get('/:userId/:kpiAssignmentId/kpis', authMiddleware, getKpiDetails);
router.get('/:kpiAssignmentId/kpis', authMiddleware, getMyKpiDetails);

module.exports = router;