const { Op } = require('sequelize');
const { SupportTicket, SupportMessage, Company, User } = require('../models');
const {
  notifySupportNewTicket,
  notifyCustomerTicketCreated,
  notifySupportCustomerReply,
} = require('../services/supportEmailService');

function canAccessTicket(ticket, user) {
  if (!ticket || !user) return false;
  if (ticket.userId === user.id) return true;
  if (user.isCompanyAdmin && ticket.companyId && ticket.companyId === user.companyId) {
    return true;
  }
  return false;
}

function getCustomerEmail(ticket, user) {
  return user?.email || ticket.contactEmail;
}

function getCustomerName(ticket, user) {
  if (user) return `${user.firstName} ${user.surname}`.trim();
  return ticket.contactName || 'Customer';
}

exports.createTicket = async (req, res) => {
  try {
    const { subject, description, category = 'other', priority = 'medium' } = req.body;

    if (!subject?.trim()) {
      return res.status(400).json({ success: false, message: 'Subject is required' });
    }
    if (!description?.trim()) {
      return res.status(400).json({ success: false, message: 'Description is required' });
    }

    const user = req.user;
    const companyId = user.companyId || null;

    const ticket = await SupportTicket.create({
      companyId,
      userId: user.id,
      contactEmail: user.email,
      contactName: `${user.firstName} ${user.surname}`.trim(),
      subject: subject.trim(),
      description: description.trim(),
      category,
      priority,
      metadata: { source: 'customer_app' },
    });

    await SupportMessage.create({
      ticketId: ticket.id,
      authorType: 'customer',
      authorName: getCustomerName(ticket, user),
      message: description.trim(),
      isInternal: false,
    });

    const company = companyId ? await Company.findByPk(companyId) : null;

    notifySupportNewTicket(ticket, company, user).catch((err) =>
      console.error('Support inbox email failed:', err.message)
    );
    notifyCustomerTicketCreated(ticket, user.email, getCustomerName(ticket, user)).catch((err) =>
      console.error('Customer confirmation email failed:', err.message)
    );

    res.status(201).json({
      success: true,
      message: 'Support ticket submitted. We will email you when we respond.',
      data: ticket,
    });
  } catch (error) {
    console.error('Customer create ticket error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.listTickets = async (req, res) => {
  try {
    const user = req.user;
    const where = user.isCompanyAdmin && user.companyId
      ? { companyId: user.companyId }
      : { userId: user.id };

    const tickets = await SupportTicket.findAll({
      where,
      attributes: [
        'id', 'subject', 'category', 'priority', 'status',
        'createdAt', 'updatedAt', 'userId',
      ],
      order: [['updatedAt', 'DESC']],
      limit: 50,
    });

    res.json({ success: true, data: tickets });
  } catch (error) {
    console.error('Customer list tickets error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getTicket = async (req, res) => {
  try {
    const ticket = await SupportTicket.findByPk(req.params.ticketId, {
      include: [
        {
          model: SupportMessage,
          as: 'messages',
          where: { isInternal: false },
          required: false,
          separate: true,
          order: [['createdAt', 'ASC']],
        },
        { model: Company, as: 'company', attributes: ['id', 'name'] },
      ],
    });

    if (!ticket || !canAccessTicket(ticket, req.user)) {
      return res.status(404).json({ success: false, message: 'Ticket not found' });
    }

    res.json({ success: true, data: ticket });
  } catch (error) {
    console.error('Customer get ticket error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.addMessage = async (req, res) => {
  try {
    const { message } = req.body;
    if (!message?.trim()) {
      return res.status(400).json({ success: false, message: 'Message is required' });
    }

    const ticket = await SupportTicket.findByPk(req.params.ticketId);
    if (!ticket || !canAccessTicket(ticket, req.user)) {
      return res.status(404).json({ success: false, message: 'Ticket not found' });
    }

    if (['closed', 'resolved'].includes(ticket.status)) {
      return res.status(400).json({
        success: false,
        message: 'This ticket is closed. Please open a new ticket if you need more help.',
      });
    }

    const supportMessage = await SupportMessage.create({
      ticketId: ticket.id,
      authorType: 'customer',
      authorName: getCustomerName(ticket, req.user),
      message: message.trim(),
      isInternal: false,
    });

    await ticket.update({ status: 'waiting' });

    notifySupportCustomerReply(ticket, message.trim(), req.user).catch((err) =>
      console.error('Support reply notification failed:', err.message)
    );

    res.status(201).json({ success: true, data: supportMessage });
  } catch (error) {
    console.error('Customer add message error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};
