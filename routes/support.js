const express = require('express');
const router = express.Router();
const supportController = require('../controllers/supportController');
const { requireSupportKey } = require('../middleware/support');

router.use(requireSupportKey);

router.get('/verify', supportController.verifyAccess);
router.get('/dashboard', supportController.getDashboardStats);

router.get('/companies', supportController.listCompanies);
router.get('/companies/:companyId', supportController.getCompany);
router.patch('/companies/:companyId', supportController.updateCompany);
router.get('/companies/:companyId/overview', supportController.getCompanyOverview);
router.get('/companies/:companyId/subscription', supportController.getCompanySubscription);
router.get('/companies/:companyId/payments', supportController.getCompanyPayments);
router.get('/companies/:companyId/users', supportController.listCompanyUsers);
router.post('/companies/:companyId/subscription/extend-trial', supportController.extendTrial);
router.post('/companies/:companyId/subscription/lifetime-offer', supportController.setLifetimeOffer);
router.post('/companies/:companyId/subscription/grant-lifetime', supportController.grantLifetime);
router.post('/companies/:companyId/subscription/cancel', supportController.cancelCompanySubscription);

router.get('/users/search', supportController.searchUsers);
router.post('/users/:userId/revoke-sessions', supportController.revokeUserSessions);

router.get('/tickets', supportController.listTickets);
router.post('/tickets', supportController.createTicket);
router.get('/tickets/:ticketId', supportController.getTicket);
router.patch('/tickets/:ticketId', supportController.updateTicket);
router.post('/tickets/:ticketId/messages', supportController.addTicketMessage);

module.exports = router;
