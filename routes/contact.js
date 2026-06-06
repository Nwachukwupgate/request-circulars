const express = require('express');
const router = express.Router();
const customerSupportController = require('../controllers/customerSupportController');
const { authenticateToken } = require('../middleware/auth');

router.use(authenticateToken);

router.get('/tickets', customerSupportController.listTickets);
router.post('/tickets', customerSupportController.createTicket);
router.get('/tickets/:ticketId', customerSupportController.getTicket);
router.post('/tickets/:ticketId/messages', customerSupportController.addMessage);

module.exports = router;
