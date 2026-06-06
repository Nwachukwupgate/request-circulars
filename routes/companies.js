const express = require('express');
const router = express.Router();
const companyController = require('../controllers/companyController');
const { authenticateToken, requireCompanyAdmin } = require('../middleware/auth');
const { requireSupportKey } = require('../middleware/support');

// Public route - Register new company (no auth required)
router.post('/register', companyController.registerCompany);

// Support-only — hidden lifetime offer (no user auth; requires X-Support-Key)
router.post(
  '/:companyId/subscription/lifetime-offer',
  requireSupportKey,
  companyController.setLifetimeOffer
);

// Get company by slug or ID (public for login page)
router.get('/:idOrSlug', companyController.getCompany);

// Protected routes - require authentication
router.use(authenticateToken);

// Update company settings (company admin only)
router.put('/:companyId', requireCompanyAdmin, companyController.updateCompany);

// Subscription management
router.get('/:companyId/subscription', companyController.getSubscriptionStatus);
router.post('/:companyId/subscription/change-plan', requireCompanyAdmin, companyController.changePlan);
router.post('/:companyId/subscription/initialize-payment', requireCompanyAdmin, companyController.initializeSubscriptionPayment);
router.get('/:companyId/subscription/verify-payment/:reference', requireCompanyAdmin, companyController.verifySubscriptionPayment);
router.post('/:companyId/subscription/activate', requireCompanyAdmin, companyController.activateSubscription);
router.post('/:companyId/subscription/cancel', requireCompanyAdmin, companyController.cancelSubscription);

// Payment history
router.get('/:companyId/payments', requireCompanyAdmin, companyController.getPaymentHistory);

// Feature access check
router.get('/:companyId/features/:feature', companyController.checkFeatureAccess);

module.exports = router;

