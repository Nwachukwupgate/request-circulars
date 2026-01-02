const express = require('express');
const multer = require('../middleware/multer');
const upload = require('../middleware/multer')
const { createTemplate, getKpiTemplates, updateTemplate, deleteTemplate, listKpiTemplates, assignKPI, getKPIDetailById, getDashboardSummary, getUsersKpi, getKpiDetails, getMyKpis, getMyKpiDetails, setMilestone, requestFeedback, getPerformanceHistory } = require('../controllers/kpiController');

const authMiddleware = require('../middleware/auth');
const router = express.Router();

router.post('/', authMiddleware, createTemplate);
router.get('/filterby', authMiddleware, getKpiTemplates);
router.put('/:id', authMiddleware, updateTemplate);
router.delete('/:id', authMiddleware, deleteTemplate);
router.get('/', authMiddleware, listKpiTemplates);
router.post('/assign', authMiddleware, assignKPI);
router.get('/dashboard/details', authMiddleware, getDashboardSummary);
router.get('/my/kpis', authMiddleware, getMyKpis);
router.get('/kpis/:id', authMiddleware, getUsersKpi);

// Quick Actions routes
router.post('/:kpiAssignmentId/milestone', authMiddleware, setMilestone);
router.post('/:kpiAssignmentId/request-feedback', authMiddleware, requestFeedback);
router.get('/:kpiAssignmentId/performance-history', authMiddleware, getPerformanceHistory);

router.get('/:userId/:kpiAssignmentId/kpis', authMiddleware, getKpiDetails);
router.get('/:kpiAssignmentId/kpis', authMiddleware, getMyKpiDetails);
router.get('/:id', authMiddleware, getKPIDetailById);

module.exports = router;