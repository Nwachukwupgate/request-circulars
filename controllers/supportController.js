const { Op } = require('sequelize');
const {
  Company,
  User,
  Department,
  Role,
  Subscription,
  Payment,
  Request,
  Circular,
  KPIAssignment,
  SupportTicket,
  SupportMessage,
  RefreshToken,
  sequelize,
} = require('../models');
const {
  LIFETIME_PRICING,
  PLAN_LIMITS,
  getPricingForCompany,
  getLifetimeAmount,
} = require('../config/billing');
const {
  grantLifetimeLicense,
  cancelCompanySubscription,
} = require('../services/subscriptionActivation');
const {
  notifySupportNewTicket,
  notifyCustomerSupportReply,
} = require('../services/supportEmailService');

function getSupportAgent(req) {
  return req.header('X-Support-Agent') || 'support';
}

function appendSupportNote(company, entry) {
  const settings = { ...(company.settings || {}) };
  settings.supportNotes = [...(settings.supportNotes || []), entry];
  return settings;
}

exports.verifyAccess = async (req, res) => {
  res.json({
    success: true,
    message: 'Support access verified',
    agent: getSupportAgent(req),
  });
};

exports.getDashboardStats = async (req, res) => {
  try {
    const [
      totalCompanies,
      activeCompanies,
      trialingCompanies,
      expiredCompanies,
      lifetimeCompanies,
      openTickets,
      urgentTickets,
      recentCompanies,
    ] = await Promise.all([
      Company.count(),
      Company.count({ where: { subscriptionStatus: 'active', isActive: true } }),
      Company.count({ where: { subscriptionStatus: 'trialing' } }),
      Company.count({
        where: {
          subscriptionStatus: { [Op.in]: ['expired', 'cancelled', 'past_due'] },
        },
      }),
      Company.count({ where: { billingType: 'lifetime' } }),
      SupportTicket.count({ where: { status: { [Op.in]: ['open', 'in_progress', 'waiting'] } } }),
      SupportTicket.count({ where: { priority: 'urgent', status: { [Op.ne]: 'closed' } } }),
      Company.findAll({
        limit: 5,
        order: [['createdAt', 'DESC']],
        attributes: ['id', 'name', 'slug', 'subscriptionStatus', 'subscriptionPlan', 'createdAt'],
      }),
    ]);

    res.json({
      success: true,
      data: {
        companies: {
          total: totalCompanies,
          active: activeCompanies,
          trialing: trialingCompanies,
          expired: expiredCompanies,
          lifetime: lifetimeCompanies,
        },
        tickets: {
          open: openTickets,
          urgent: urgentTickets,
        },
        recentCompanies,
      },
    });
  } catch (error) {
    console.error('Support dashboard stats error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.listCompanies = async (req, res) => {
  try {
    const {
      page = 1,
      limit = 20,
      q,
      subscriptionStatus,
      subscriptionPlan,
      billingType,
      lifetimeOfferEnabled,
      isActive,
    } = req.query;

    const where = {};
    const offset = (parseInt(page, 10) - 1) * parseInt(limit, 10);

    if (q) {
      where[Op.or] = [
        { name: { [Op.iLike]: `%${q}%` } },
        { slug: { [Op.iLike]: `%${q}%` } },
        { email: { [Op.iLike]: `%${q}%` } },
      ];
    }
    if (subscriptionStatus) where.subscriptionStatus = subscriptionStatus;
    if (subscriptionPlan) where.subscriptionPlan = subscriptionPlan;
    if (billingType) where.billingType = billingType;
    if (lifetimeOfferEnabled === 'true') where.lifetimeOfferEnabled = true;
    if (isActive !== undefined) where.isActive = isActive === 'true';

    const { count, rows } = await Company.findAndCountAll({
      where,
      attributes: [
        'id', 'name', 'slug', 'email', 'country', 'currency',
        'subscriptionPlan', 'subscriptionStatus', 'billingCycle', 'billingType',
        'trialEndDate', 'subscriptionEndDate', 'lifetimeOfferEnabled',
        'lifetimePurchasedAt', 'isActive', 'createdAt',
      ],
      order: [['createdAt', 'DESC']],
      limit: parseInt(limit, 10),
      offset,
    });

    res.json({
      success: true,
      data: {
        companies: rows,
        pagination: {
          total: count,
          page: parseInt(page, 10),
          limit: parseInt(limit, 10),
          totalPages: Math.ceil(count / parseInt(limit, 10)),
        },
      },
    });
  } catch (error) {
    console.error('Support list companies error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getCompany = async (req, res) => {
  try {
    const { companyId } = req.params;

    const company = await Company.findByPk(companyId, {
      include: [
        { model: Department, as: 'departments', attributes: ['id', 'name'] },
        { model: Role, as: 'roles', attributes: ['id', 'name'] },
      ],
    });

    if (!company) {
      return res.status(404).json({ success: false, message: 'Company not found' });
    }

    const [userCount, departmentCount, requestCount, circularCount, kpiCount, adminUser] =
      await Promise.all([
        User.count({ where: { companyId } }),
        Department.count({ where: { companyId } }),
        Request.count({
          include: [{ model: User, as: 'user', where: { companyId }, required: true, attributes: [] }],
        }),
        Circular.count({ where: { companyId } }).catch(() => 0),
        KPIAssignment.count({
          include: [{ model: User, as: 'staff', where: { companyId }, required: true, attributes: [] }],
        }),
        User.findOne({
          where: { companyId, isCompanyAdmin: true },
          attributes: ['id', 'firstName', 'surname', 'email', 'lastActiveAt'],
        }),
      ]);

    const activeSubscription = await Subscription.findOne({
      where: { companyId },
      order: [['createdAt', 'DESC']],
    });

    const { currency, region, regionLabel, pricing } = getPricingForCompany(company);
    const lifetimePricing = LIFETIME_PRICING[currency] || LIFETIME_PRICING.USD;

    res.json({
      success: true,
      data: {
        ...company.toJSON(),
        currency,
        region,
        regionLabel,
        pricing,
        lifetimePricing,
        lifetimeAmount: getLifetimeAmount(company),
        usage: {
          users: userCount,
          departments: departmentCount,
          requests: requestCount,
          circulars: circularCount,
          kpiAssignments: kpiCount,
        },
        companyAdmin: adminUser,
        billing: {
          billingType: company.billingType,
          recurring: activeSubscription?.metadata?.recurring === true,
          isLifetime: company.billingType === 'lifetime',
          paystackCustomerId: company.paystackCustomerId,
          paystackSubscriptionCode: activeSubscription?.paystackSubscriptionCode || null,
          lifetimePurchasedAt: company.lifetimePurchasedAt,
          supportNotes: company.settings?.supportNotes || [],
        },
      },
    });
  } catch (error) {
    console.error('Support get company error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.updateCompany = async (req, res) => {
  try {
    const { companyId } = req.params;
    const {
      isActive,
      subscriptionPlan,
      subscriptionStatus,
      note,
      maxUsers,
      features,
    } = req.body;

    const company = await Company.findByPk(companyId);
    if (!company) {
      return res.status(404).json({ success: false, message: 'Company not found' });
    }

    const updates = {};
    if (typeof isActive === 'boolean') updates.isActive = isActive;
    if (subscriptionPlan && PLAN_LIMITS[subscriptionPlan]) {
      updates.subscriptionPlan = subscriptionPlan;
      const limits = PLAN_LIMITS[subscriptionPlan];
      updates.maxUsers = limits.maxUsers || 999999;
      updates.maxDepartments = limits.maxDepartments || 999999;
      updates.features = limits.features;
    }
    if (subscriptionStatus) updates.subscriptionStatus = subscriptionStatus;
    if (maxUsers != null) updates.maxUsers = maxUsers;
    if (features) updates.features = features;

    if (note) {
      updates.settings = appendSupportNote(company, {
        at: new Date().toISOString(),
        by: getSupportAgent(req),
        action: 'note',
        note,
      });
    }

    await company.update(updates);

    res.json({
      success: true,
      message: 'Company updated',
      data: await Company.findByPk(companyId),
    });
  } catch (error) {
    console.error('Support update company error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.extendTrial = async (req, res) => {
  try {
    const { companyId } = req.params;
    const { days = 14 } = req.body;

    const company = await Company.findByPk(companyId);
    if (!company) {
      return res.status(404).json({ success: false, message: 'Company not found' });
    }

    const baseDate =
      company.trialEndDate && new Date(company.trialEndDate) > new Date()
        ? new Date(company.trialEndDate)
        : new Date();
    baseDate.setDate(baseDate.getDate() + parseInt(days, 10));

    await company.update({
      subscriptionStatus: 'trialing',
      trialEndDate: baseDate,
      settings: appendSupportNote(company, {
        at: new Date().toISOString(),
        by: getSupportAgent(req),
        action: 'extend_trial',
        days: parseInt(days, 10),
      }),
    });

    res.json({
      success: true,
      message: `Trial extended by ${days} day(s)`,
      data: { trialEndDate: baseDate },
    });
  } catch (error) {
    console.error('Support extend trial error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.setLifetimeOffer = async (req, res) => {
  try {
    const { companyId } = req.params;
    const { enabled, priceOverrides } = req.body;

    if (typeof enabled !== 'boolean') {
      return res.status(400).json({ success: false, message: 'enabled (boolean) is required' });
    }

    const company = await Company.findByPk(companyId);
    if (!company) {
      return res.status(404).json({ success: false, message: 'Company not found' });
    }

    if (company.billingType === 'lifetime') {
      return res.status(400).json({ success: false, message: 'Company already has lifetime license' });
    }

    const settings = appendSupportNote(company, {
      at: new Date().toISOString(),
      by: getSupportAgent(req),
      action: enabled ? 'enable_lifetime_offer' : 'disable_lifetime_offer',
    });

    if (priceOverrides && typeof priceOverrides === 'object') {
      settings.lifetimePriceOverrides = priceOverrides;
    } else if (!enabled) {
      delete settings.lifetimePriceOverrides;
    }

    await company.update({
      lifetimeOfferEnabled: enabled,
      settings,
    });

    res.json({
      success: true,
      message: enabled ? 'Lifetime offer enabled' : 'Lifetime offer disabled',
      data: {
        lifetimeOfferEnabled: enabled,
        lifetimeAmount: enabled ? getLifetimeAmount(company) : null,
      },
    });
  } catch (error) {
    console.error('Support set lifetime offer error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.grantLifetime = async (req, res) => {
  try {
    const { companyId } = req.params;
    const { plan, reason } = req.body;

    const result = await grantLifetimeLicense({
      companyId: parseInt(companyId, 10),
      plan,
      reason,
      grantedBy: getSupportAgent(req),
    });

    res.json({
      success: true,
      message: 'Lifetime license granted',
      data: result,
    });
  } catch (error) {
    console.error('Support grant lifetime error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getCompanySubscription = async (req, res) => {
  try {
    const { companyId } = req.params;
    const company = await Company.findByPk(companyId);

    if (!company) {
      return res.status(404).json({ success: false, message: 'Company not found' });
    }

    const [userCount, departmentCount, activeSubscription, payments] = await Promise.all([
      User.count({ where: { companyId } }),
      Department.count({ where: { companyId } }),
      Subscription.findOne({ where: { companyId }, order: [['createdAt', 'DESC']] }),
      Payment.findAll({
        where: { companyId },
        order: [['createdAt', 'DESC']],
        limit: 10,
      }),
    ]);

    const { currency, region, regionLabel, pricing } = getPricingForCompany(company);
    const isLifetime = company.billingType === 'lifetime';

    res.json({
      success: true,
      data: {
        company: company.toJSON(),
        usage: { users: userCount, departments: departmentCount },
        currency,
        region,
        regionLabel,
        pricing,
        lifetimePricing: LIFETIME_PRICING[currency] || LIFETIME_PRICING.USD,
        lifetimeAmount: getLifetimeAmount(company),
        billing: {
          billingType: company.billingType,
          recurring: activeSubscription?.metadata?.recurring === true && !isLifetime,
          isLifetime,
          paystackSubscriptionCode: activeSubscription?.paystackSubscriptionCode,
          lifetimePurchasedAt: company.lifetimePurchasedAt,
          lifetimeOfferEnabled: company.lifetimeOfferEnabled,
          nextBillingDate: isLifetime ? null : company.subscriptionEndDate,
        },
        recentPayments: payments,
      },
    });
  } catch (error) {
    console.error('Support get subscription error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getCompanyPayments = async (req, res) => {
  try {
    const { companyId } = req.params;
    const { page = 1, limit = 20 } = req.query;
    const offset = (parseInt(page, 10) - 1) * parseInt(limit, 10);

    const { count, rows } = await Payment.findAndCountAll({
      where: { companyId },
      order: [['createdAt', 'DESC']],
      limit: parseInt(limit, 10),
      offset,
    });

    res.json({
      success: true,
      data: {
        payments: rows,
        pagination: {
          total: count,
          page: parseInt(page, 10),
          limit: parseInt(limit, 10),
          totalPages: Math.ceil(count / parseInt(limit, 10)),
        },
      },
    });
  } catch (error) {
    console.error('Support get payments error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.cancelCompanySubscription = async (req, res) => {
  try {
    const { companyId } = req.params;
    const { reason, immediate = false } = req.body;

    const result = await cancelCompanySubscription({
      companyId: parseInt(companyId, 10),
      reason: reason || `Cancelled by support (${getSupportAgent(req)})`,
      immediate: Boolean(immediate),
    });

    res.json({ success: true, message: 'Subscription cancelled', data: result });
  } catch (error) {
    console.error('Support cancel subscription error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.listCompanyUsers = async (req, res) => {
  try {
    const { companyId } = req.params;
    const { page = 1, limit = 50, q } = req.query;
    const offset = (parseInt(page, 10) - 1) * parseInt(limit, 10);
    const where = { companyId };

    if (q) {
      where[Op.or] = [
        { firstName: { [Op.iLike]: `%${q}%` } },
        { surname: { [Op.iLike]: `%${q}%` } },
        { email: { [Op.iLike]: `%${q}%` } },
      ];
    }

    const { count, rows } = await User.findAndCountAll({
      where,
      attributes: [
        'id', 'firstName', 'surname', 'email', 'isCompanyAdmin',
        'employeeType', 'lastActiveAt', 'createdAt',
      ],
      include: [
        { model: Role, as: 'role', attributes: ['id', 'name'] },
        { model: Department, as: 'department', attributes: ['id', 'name'] },
      ],
      order: [['createdAt', 'DESC']],
      limit: parseInt(limit, 10),
      offset,
    });

    res.json({
      success: true,
      data: {
        users: rows,
        pagination: {
          total: count,
          page: parseInt(page, 10),
          limit: parseInt(limit, 10),
          totalPages: Math.ceil(count / parseInt(limit, 10)),
        },
      },
    });
  } catch (error) {
    console.error('Support list users error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.searchUsers = async (req, res) => {
  try {
    const { q, limit = 20 } = req.query;
    if (!q || q.length < 2) {
      return res.status(400).json({ success: false, message: 'Query must be at least 2 characters' });
    }

    const users = await User.findAll({
      where: {
        [Op.or]: [
          { email: { [Op.iLike]: `%${q}%` } },
          { firstName: { [Op.iLike]: `%${q}%` } },
          { surname: { [Op.iLike]: `%${q}%` } },
        ],
      },
      attributes: ['id', 'firstName', 'surname', 'email', 'isCompanyAdmin', 'companyId', 'lastActiveAt'],
      include: [
        { model: Company, as: 'company', attributes: ['id', 'name', 'slug', 'subscriptionStatus'] },
      ],
      limit: parseInt(limit, 10),
      order: [['lastActiveAt', 'DESC NULLS LAST']],
    });

    res.json({ success: true, data: users });
  } catch (error) {
    console.error('Support search users error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.revokeUserSessions = async (req, res) => {
  try {
    const { userId } = req.params;
    const deleted = await RefreshToken.destroy({ where: { userId } });
    res.json({
      success: true,
      message: `Revoked ${deleted} session(s)`,
      data: { sessionsRevoked: deleted },
    });
  } catch (error) {
    console.error('Support revoke sessions error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getCompanyOverview = async (req, res) => {
  try {
    const { companyId } = req.params;

    const [requests, circulars, tickets] = await Promise.all([
      Request.findAll({
        limit: 10,
        order: [['createdAt', 'DESC']],
        attributes: ['id', 'title', 'finalStatus', 'requestType', 'createdAt'],
        include: [
          {
            model: User,
            as: 'user',
            where: { companyId },
            required: true,
            attributes: ['id', 'firstName', 'surname'],
          },
        ],
      }),
      Circular.findAll({
        where: { companyId },
        limit: 10,
        order: [['createdAt', 'DESC']],
        attributes: ['id', 'title', 'createdAt'],
      }).catch(() => []),
      SupportTicket.findAll({
        where: { companyId },
        limit: 10,
        order: [['updatedAt', 'DESC']],
        attributes: ['id', 'subject', 'status', 'priority', 'updatedAt'],
      }),
    ]);

    res.json({
      success: true,
      data: { recentRequests: requests, recentCirculars: circulars, supportTickets: tickets },
    });
  } catch (error) {
    console.error('Support company overview error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.listTickets = async (req, res) => {
  try {
    const { page = 1, limit = 20, status, priority, companyId, q } = req.query;
    const where = {};
    const offset = (parseInt(page, 10) - 1) * parseInt(limit, 10);

    if (status) where.status = status;
    if (priority) where.priority = priority;
    if (companyId) where.companyId = companyId;
    if (q) {
      where[Op.or] = [
        { subject: { [Op.iLike]: `%${q}%` } },
        { contactEmail: { [Op.iLike]: `%${q}%` } },
        { contactName: { [Op.iLike]: `%${q}%` } },
      ];
    }

    const { count, rows } = await SupportTicket.findAndCountAll({
      where,
      include: [
        { model: Company, as: 'company', attributes: ['id', 'name', 'slug'] },
        { model: User, as: 'user', attributes: ['id', 'firstName', 'surname', 'email'] },
      ],
      order: [['updatedAt', 'DESC']],
      limit: parseInt(limit, 10),
      offset,
    });

    res.json({
      success: true,
      data: {
        tickets: rows,
        pagination: {
          total: count,
          page: parseInt(page, 10),
          limit: parseInt(limit, 10),
          totalPages: Math.ceil(count / parseInt(limit, 10)),
        },
      },
    });
  } catch (error) {
    console.error('Support list tickets error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getTicket = async (req, res) => {
  try {
    const ticket = await SupportTicket.findByPk(req.params.ticketId, {
      include: [
        { model: Company, as: 'company', attributes: ['id', 'name', 'slug', 'email'] },
        { model: User, as: 'user', attributes: ['id', 'firstName', 'surname', 'email'] },
        {
          model: SupportMessage,
          as: 'messages',
          separate: true,
          order: [['createdAt', 'ASC']],
        },
      ],
    });

    if (!ticket) {
      return res.status(404).json({ success: false, message: 'Ticket not found' });
    }

    res.json({ success: true, data: ticket });
  } catch (error) {
    console.error('Support get ticket error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.createTicket = async (req, res) => {
  try {
    const {
      companyId,
      userId,
      contactEmail,
      contactName,
      subject,
      description,
      category = 'other',
      priority = 'medium',
      assignedTo,
    } = req.body;

    if (!subject) {
      return res.status(400).json({ success: false, message: 'subject is required' });
    }

    const ticket = await SupportTicket.create({
      companyId: companyId || null,
      userId: userId || null,
      contactEmail,
      contactName,
      subject,
      description,
      category,
      priority,
      assignedTo: assignedTo || getSupportAgent(req),
      metadata: { createdBy: getSupportAgent(req) },
    });

    if (description) {
      await SupportMessage.create({
        ticketId: ticket.id,
        authorType: 'support',
        authorName: getSupportAgent(req),
        message: description,
        isInternal: false,
      });
    }

    const company = ticket.companyId ? await Company.findByPk(ticket.companyId) : null;
    const user = ticket.userId ? await User.findByPk(ticket.userId) : null;
    notifySupportNewTicket(ticket, company, user).catch((err) =>
      console.error('Support inbox email failed:', err.message)
    );

    res.status(201).json({ success: true, data: ticket });
  } catch (error) {
    console.error('Support create ticket error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.updateTicket = async (req, res) => {
  try {
    const { ticketId } = req.params;
    const { status, priority, assignedTo, category } = req.body;

    const ticket = await SupportTicket.findByPk(ticketId);
    if (!ticket) {
      return res.status(404).json({ success: false, message: 'Ticket not found' });
    }

    await ticket.update({
      ...(status && { status }),
      ...(priority && { priority }),
      ...(assignedTo !== undefined && { assignedTo }),
      ...(category && { category }),
    });

    res.json({ success: true, data: ticket });
  } catch (error) {
    console.error('Support update ticket error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.addTicketMessage = async (req, res) => {
  try {
    const { ticketId } = req.params;
    const { message, isInternal = false } = req.body;

    if (!message) {
      return res.status(400).json({ success: false, message: 'message is required' });
    }

    const ticket = await SupportTicket.findByPk(ticketId);
    if (!ticket) {
      return res.status(404).json({ success: false, message: 'Ticket not found' });
    }

    const supportMessage = await SupportMessage.create({
      ticketId,
      authorType: 'support',
      authorName: getSupportAgent(req),
      message,
      isInternal: Boolean(isInternal),
    });

    if (ticket.status === 'open') {
      await ticket.update({ status: 'in_progress' });
    }

    if (!isInternal) {
      const user = ticket.userId ? await User.findByPk(ticket.userId) : null;
      const email = user?.email || ticket.contactEmail;
      const name = user ? `${user.firstName} ${user.surname}`.trim() : ticket.contactName;
      notifyCustomerSupportReply(ticket, message, email, name).catch((err) =>
        console.error('Customer reply email failed:', err.message)
      );
    }

    res.status(201).json({ success: true, data: supportMessage });
  } catch (error) {
    console.error('Support add ticket message error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};
