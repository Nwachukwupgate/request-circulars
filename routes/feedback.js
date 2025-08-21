const express = require('express');
const router = express.Router();
const { generateKPIInsights, getDailyReminder, getPersonalizedRecommendations, getPredictiveAnalysis, trackResourceUsage, createKpiFeedback, generateMyKPIInsights, createKpiReport } = require('../controllers/feedbackController');
const authMiddleware = require('../middleware/auth')

// Apply authentication middleware to all routes
router.use(authMiddleware);

// Generate AI insights for a specific KPI
router.post('/kpi/:kpiAssignmentId/insights', generateKPIInsights);
router.get('/kpi/:userId/insights/:kpiAssignmentId', generateKPIInsights);

router.get('/my-kpi/insights/:kpiAssignmentId', generateMyKPIInsights);

// Get predictive analysis for KPI completion
router.get('/kpi/:kpiAssignmentId/prediction', getPredictiveAnalysis);

// Get daily reminder for user
router.get('/daily-reminder', getDailyReminder);

// Get personalized recommendations
router.get('/recommendations', getPersonalizedRecommendations);

// Track resource usage and rating
router.post('/resource/:resourceId/track', trackResourceUsage);

router.post('/kpi/create/managersfeedback', createKpiFeedback);

router.post('/kpi/create/kpireports', createKpiReport);

module.exports = router;