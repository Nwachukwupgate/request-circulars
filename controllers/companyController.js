const { Company, Subscription, Payment, User, Department, Role, sequelize } = require('../models');
const bcrypt = require('bcryptjs');
const { PRICING, PLAN_LIMITS, getPlanAmount, getLifetimeAmount, toPaystackAmount, resolveCurrencyFromCountry, getPricingForCompany, LIFETIME_PRICING } = require('../config/billing');
const {
  getPublicKey,
  generatePaymentReference,
  initializeTransaction,
  verifyTransaction,
  verifyWebhookSignature,
} = require('../services/paystackService');
const { getOrCreatePaystackPlan } = require('../services/paystackPlanService');
const {
  fulfillSubscriptionPayment,
  fulfillPayment,
  linkPaystackSubscription,
  resolvePaystackSubscriptionCode,
  handleSubscriptionCreated,
  cancelCompanySubscription,
  handlePaymentFailed,
  handleSubscriptionDisabled,
} = require('../services/subscriptionActivation');

// Generate URL-friendly slug from company name
const generateSlug = (name) => {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
};

// Ensure slug is unique
const ensureUniqueSlug = async (baseSlug) => {
  let slug = baseSlug;
  let counter = 1;
  
  while (await Company.findOne({ where: { slug } })) {
    slug = `${baseSlug}-${counter}`;
    counter++;
  }
  
  return slug;
};

/**
 * Register a new company (tenant) with free trial
 */
exports.registerCompany = async (req, res) => {
  const t = await sequelize.transaction();
  
  try {
    const {
      companyName,
      email,
      phone,
      country,
      industry,
      size,
      // Admin user details
      adminFirstName,
      adminSurname,
      adminEmail,
      adminPassword,
      // Optional
      plan = 'starter',
      billingCycle = 'monthly'
    } = req.body;

    // Validate required fields
    if (!companyName || !email || !adminFirstName || !adminSurname || !adminEmail || !adminPassword) {
      return res.status(400).json({ 
        success: false, 
        message: 'Missing required fields' 
      });
    }

    // Check if admin email already exists
    const existingUser = await User.findOne({ where: { email: adminEmail } });
    if (existingUser) {
      return res.status(400).json({ 
        success: false, 
        message: 'A user with this email already exists' 
      });
    }

    // Determine currency based on country (aligned with internalops regional pricing)
    const currency = resolveCurrencyFromCountry(country);

    // Generate unique slug
    const slug = await ensureUniqueSlug(generateSlug(companyName));

    // Set trial dates
    const trialStartDate = new Date();
    const trialEndDate = new Date();
    trialEndDate.setDate(trialEndDate.getDate() + 14); // 14-day trial

    // Get plan limits
    const planLimits = PLAN_LIMITS[plan] || PLAN_LIMITS.starter;

    // Create company
    const company = await Company.create({
      name: companyName,
      slug,
      email,
      phone,
      country,
      industry,
      size,
      currency,
      subscriptionPlan: plan,
      subscriptionStatus: 'trialing',
      trialStartDate,
      trialEndDate,
      billingCycle,
      maxUsers: planLimits.maxUsers || 999999,
      maxDepartments: planLimits.maxDepartments || 999999,
      features: planLimits.features
    }, { transaction: t });

    // Create default ICT department
    const ictDepartment = await Department.create({
      companyId: company.id,
      name: 'ICT'
    }, { transaction: t });

    // Create default admin role
    const adminRole = await Role.create({
      companyId: company.id,
      name: 'Admin',
      permissions: {
        manageUsers: true,
        manageDepartments: true,
        manageRoles: true,
        manageRequests: true,
        manageCirculars: true,
        viewReports: true,
        manageSettings: true
      }
    }, { transaction: t });

    // Create additional default roles
    await Role.bulkCreate([
      { companyId: company.id, name: 'Staff', permissions: { viewRequests: true, createRequests: true } },
      { companyId: company.id, name: 'Head of Department', permissions: { viewRequests: true, createRequests: true, approveRequests: true, manageCirculars: true } },
      { companyId: company.id, name: 'Manager', permissions: { viewRequests: true, createRequests: true, approveRequests: true } }
    ], { transaction: t });

    // Hash password
    const hashedPassword = await bcrypt.hash(adminPassword, 10);

    // Create admin user in ICT department
    const adminUser = await User.create({
      companyId: company.id,
      firstName: adminFirstName,
      surname: adminSurname,
      email: adminEmail,
      password: hashedPassword,
      departmentId: ictDepartment.id,
      roleId: adminRole.id,
      employeeType: 'staff',
      isCompanyAdmin: true
    }, { transaction: t });

    await t.commit();

    res.status(201).json({
      success: true,
      message: 'Company registered successfully. Your 14-day free trial has started!',
      data: {
        company: {
          id: company.id,
          name: company.name,
          slug: company.slug,
          subscriptionStatus: company.subscriptionStatus,
          trialEndDate: company.trialEndDate,
          plan: company.subscriptionPlan
        },
        admin: {
          id: adminUser.id,
          email: adminUser.email,
          firstName: adminUser.firstName,
          surname: adminUser.surname
        }
      }
    });

  } catch (error) {
    await t.rollback();
    console.error('Company registration error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to register company',
      error: error.message 
    });
  }
};

/**
 * Get company details by slug or ID
 */
exports.getCompany = async (req, res) => {
  try {
    const { idOrSlug } = req.params;
    
    const where = isNaN(idOrSlug) ? { slug: idOrSlug } : { id: idOrSlug };
    
    const company = await Company.findOne({
      where,
      attributes: {
        exclude: ['lifetimeOfferEnabled', 'settings', 'stripeCustomerId', 'paystackCustomerId'],
      },
      include: [
        { model: Department, as: 'departments' },
        { model: Role, as: 'roles' }
      ]
    });

    if (!company) {
      return res.status(404).json({ 
        success: false, 
        message: 'Company not found' 
      });
    }

    res.json({
      success: true,
      data: company
    });

  } catch (error) {
    console.error('Get company error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to fetch company',
      error: error.message 
    });
  }
};

/**
 * Update company settings
 */
exports.updateCompany = async (req, res) => {
  try {
    const { companyId } = req.params;
    const updates = req.body;

    // Fields that can be updated
    const allowedUpdates = [
      'name', 'phone', 'address', 'logo', 'website', 
      'industry', 'timezone', 'settings'
    ];

    const filteredUpdates = {};
    allowedUpdates.forEach(field => {
      if (updates[field] !== undefined) {
        filteredUpdates[field] = updates[field];
      }
    });

    await Company.update(filteredUpdates, {
      where: { id: companyId }
    });

    const company = await Company.findByPk(companyId);

    res.json({
      success: true,
      message: 'Company updated successfully',
      data: company
    });

  } catch (error) {
    console.error('Update company error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to update company',
      error: error.message 
    });
  }
};

/**
 * Get subscription status and details
 */
exports.getSubscriptionStatus = async (req, res) => {
  try {
    const { companyId } = req.params;

    if (req.user?.companyId && parseInt(companyId, 10) !== req.user.companyId) {
      return res.status(403).json({
        success: false,
        message: 'Access denied to this company',
      });
    }

    const company = await Company.findByPk(companyId, {
      attributes: [
        'id', 'name', 'country', 'subscriptionPlan', 'subscriptionStatus',
        'trialStartDate', 'trialEndDate', 'subscriptionStartDate',
        'subscriptionEndDate', 'billingCycle', 'billingType', 'currency',
        'lifetimeOfferEnabled', 'lifetimePurchasedAt',
        'maxUsers', 'maxDepartments', 'features', 'settings',
      ]
    });

    if (!company) {
      return res.status(404).json({ 
        success: false, 
        message: 'Company not found' 
      });
    }

    // Get current user count
    const userCount = await User.count({ where: { companyId } });
    const departmentCount = await Department.count({ where: { companyId } });

    // Calculate days remaining in trial
    let daysRemaining = null;
    if (company.subscriptionStatus === 'trialing' && company.trialEndDate) {
      const now = new Date();
      const trialEnd = new Date(company.trialEndDate);
      daysRemaining = Math.max(0, Math.ceil((trialEnd - now) / (1000 * 60 * 60 * 24)));
    }

    const { currency, region, regionLabel, pricing } = getPricingForCompany(company);

    const activeSubscription = await Subscription.findOne({
      where: { companyId },
      order: [['createdAt', 'DESC']],
    });

    const recurring = activeSubscription?.metadata?.recurring === true;
    const isLifetime =
      company.billingType === 'lifetime' || activeSubscription?.metadata?.lifetime === true;
    const cancelAtPeriodEnd = activeSubscription?.metadata?.cancelAtPeriodEnd === true;

    const responseData = {
      ...company.toJSON(),
      usage: {
        users: userCount,
        maxUsers: company.maxUsers,
        departments: departmentCount,
        maxDepartments: company.maxDepartments
      },
      trial: {
        isTrialing: company.subscriptionStatus === 'trialing',
        daysRemaining
      },
      currency,
      region,
      regionLabel,
      pricing,
      billing: {
        billingType: company.billingType || 'recurring',
        recurring: recurring && !isLifetime,
        isLifetime,
        paystackSubscriptionCode: activeSubscription?.paystackSubscriptionCode || null,
        cancelAtPeriodEnd,
        cancelledAt: activeSubscription?.cancelledAt || null,
        nextBillingDate: isLifetime ? null : company.subscriptionEndDate,
        currentPeriodEnd: isLifetime
          ? null
          : activeSubscription?.currentPeriodEnd || company.subscriptionEndDate,
        lifetimePurchasedAt: company.lifetimePurchasedAt,
      },
    };

    if (company.lifetimeOfferEnabled && !isLifetime) {
      const lifetimePricing = LIFETIME_PRICING[currency] || LIFETIME_PRICING.USD;
      responseData.lifetimeOfferEnabled = true;
      responseData.lifetimePricing = lifetimePricing;
      responseData.lifetimeAmount = getLifetimeAmount(company);
    }

    res.json({
      success: true,
      data: responseData,
    });

  } catch (error) {
    console.error('Get subscription status error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to fetch subscription status',
      error: error.message 
    });
  }
};

/**
 * Upgrade/change subscription plan
 */
exports.changePlan = async (req, res) => {
  const t = await sequelize.transaction();
  
  try {
    const { companyId } = req.params;
    const { plan, billingCycle = 'monthly' } = req.body;

    if (!['starter', 'professional', 'enterprise'].includes(plan)) {
      return res.status(400).json({ 
        success: false, 
        message: 'Invalid plan' 
      });
    }

    const company = await Company.findByPk(companyId);
    if (!company) {
      return res.status(404).json({ 
        success: false, 
        message: 'Company not found' 
      });
    }

    if (req.user?.companyId && parseInt(companyId, 10) !== req.user.companyId) {
      return res.status(403).json({
        success: false,
        message: 'Access denied to this company',
      });
    }

    const planLimits = PLAN_LIMITS[plan];
    const { currency, pricing } = getPricingForCompany(company);
    const amount = pricing[plan][billingCycle];

    // Update company
    await company.update({
      subscriptionPlan: plan,
      billingCycle,
      maxUsers: planLimits.maxUsers || 999999,
      maxDepartments: planLimits.maxDepartments || 999999,
      features: planLimits.features
    }, { transaction: t });

    await t.commit();

    res.json({
      success: true,
      message: `Plan changed to ${plan}`,
      data: {
        plan,
        billingCycle,
        amount,
        currency: company.currency,
        features: planLimits.features
      }
    });

  } catch (error) {
    await t.rollback();
    console.error('Change plan error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to change plan',
      error: error.message 
    });
  }
};

/**
 * Initialize Paystack checkout for subscription renewal
 */
exports.initializeSubscriptionPayment = async (req, res) => {
  try {
    const { companyId } = req.params;
    const { billingType: requestedBillingType = 'recurring' } = req.body || {};

    if (req.user?.companyId && parseInt(companyId, 10) !== req.user.companyId) {
      return res.status(403).json({
        success: false,
        message: 'Access denied to this company',
      });
    }

    const company = await Company.findByPk(companyId);
    if (!company) {
      return res.status(404).json({
        success: false,
        message: 'Company not found',
      });
    }

    if (!process.env.PAYSTACK_SECRET_KEY) {
      return res.status(503).json({
        success: false,
        message: 'Online payments are not configured. Contact support.',
      });
    }

    const isLifetime = requestedBillingType === 'lifetime';

    if (isLifetime) {
      if (!company.lifetimeOfferEnabled) {
        return res.status(403).json({
          success: false,
          message: 'Lifetime license is not available for your account. Contact support.',
        });
      }
    } else if (requestedBillingType !== 'recurring') {
      return res.status(400).json({
        success: false,
        message: 'Invalid billing type',
      });
    }

    const amount = isLifetime ? getLifetimeAmount(company) : getPlanAmount(company);
    const reference = generatePaymentReference(company.id);
    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:3000';
    const callbackUrl = `${frontendUrl}/subscription/callback`;
    const paystackPlanCode = isLifetime ? null : await getOrCreatePaystackPlan(company);

    await Payment.create({
      companyId: company.id,
      amount,
      currency: company.currency,
      status: 'pending',
      paymentMethod: 'paystack',
      paystackReference: reference,
      description: isLifetime
        ? `${company.subscriptionPlan} plan - lifetime license (one-time)`
        : `${company.subscriptionPlan} plan - ${company.billingCycle} (recurring)`,
      metadata: {
        plan: company.subscriptionPlan,
        billingCycle: company.billingCycle,
        billingType: isLifetime ? 'lifetime' : 'recurring',
        initiatedBy: req.user.id,
        recurring: !isLifetime,
        paystackPlanCode,
      },
    });

    const paystackData = await initializeTransaction({
      email: req.user.email,
      amount,
      currency: company.currency,
      reference,
      callbackUrl,
      planCode: paystackPlanCode,
      metadata: {
        company_id: String(company.id),
        user_id: String(req.user.id),
        plan: company.subscriptionPlan,
        billing_cycle: company.billingCycle,
        billing_type: isLifetime ? 'lifetime' : 'recurring',
        recurring: isLifetime ? 'false' : 'true',
      },
    });

    res.json({
      success: true,
      data: {
        reference: paystackData.reference,
        accessCode: paystackData.access_code,
        authorizationUrl: paystackData.authorization_url,
        amount: toPaystackAmount(amount, company.currency),
        currency: company.currency,
        publicKey: getPublicKey(),
        email: req.user.email,
        billingType: isLifetime ? 'lifetime' : 'recurring',
        recurring: !isLifetime,
        paystackPlanCode,
      },
    });
  } catch (error) {
    console.error('Initialize subscription payment error:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to initialize payment',
    });
  }
};

/**
 * Verify Paystack payment and activate subscription (called after checkout)
 */
exports.verifySubscriptionPayment = async (req, res) => {
  try {
    const { companyId, reference } = req.params;

    if (req.user?.companyId && parseInt(companyId, 10) !== req.user.companyId) {
      return res.status(403).json({
        success: false,
        message: 'Access denied to this company',
      });
    }

    const transaction = await verifyTransaction(reference);

    if (transaction.status !== 'success') {
      return res.status(400).json({
        success: false,
        message: `Payment not completed (status: ${transaction.status})`,
      });
    }

    const metadataCompanyId = transaction.metadata?.company_id;
    if (metadataCompanyId && parseInt(metadataCompanyId, 10) !== parseInt(companyId, 10)) {
      return res.status(403).json({
        success: false,
        message: 'Payment does not belong to this company',
      });
    }

    const result = await fulfillPayment({
      companyId: parseInt(companyId, 10),
      paystackReference: reference,
      paystackAmount: transaction.amount,
      paystackCurrency: transaction.currency,
      channel: transaction.channel,
      paidAt: transaction.paid_at,
      transaction,
    });

    const isLifetime =
      result.isLifetime ||
      transaction.metadata?.billing_type === 'lifetime';

    if (!isLifetime) {
      const paystackSubscriptionCode = await resolvePaystackSubscriptionCode(transaction);
      if (paystackSubscriptionCode) {
        await linkPaystackSubscription({
          companyId: parseInt(companyId, 10),
          paystackSubscriptionCode,
          transaction,
        });
      }
    }

    res.json({
      success: true,
      message: result.alreadyFulfilled
        ? 'Subscription is already active'
        : isLifetime
          ? 'Lifetime license activated successfully'
          : result.isRenewal
            ? 'Subscription renewed successfully'
            : 'Recurring subscription activated successfully',
      data: {
        plan: result.company.subscriptionPlan,
        status: result.company.subscriptionStatus,
        billingType: result.company.billingType,
        currentPeriodEnd: result.company.subscriptionEndDate,
        recurring: !isLifetime,
        isLifetime,
      },
    });
  } catch (error) {
    console.error('Verify subscription payment error:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to verify payment',
    });
  }
};

/**
 * Cancel recurring Paystack subscription (user can end at any time).
 */
exports.cancelSubscription = async (req, res) => {
  try {
    const { companyId } = req.params;
    const { reason, immediate = false } = req.body;

    if (req.user?.companyId && parseInt(companyId, 10) !== req.user.companyId) {
      return res.status(403).json({
        success: false,
        message: 'Access denied to this company',
      });
    }

    const result = await cancelCompanySubscription({
      companyId: parseInt(companyId, 10),
      reason,
      immediate: Boolean(immediate),
    });

    res.json({
      success: true,
      message: result.immediate
        ? 'Subscription ended immediately'
        : 'Auto-renewal cancelled. You keep access until the end of your billing period.',
      data: {
        accessUntil: result.accessUntil,
        subscriptionStatus: result.company.subscriptionStatus,
        cancelAtPeriodEnd: !result.immediate,
      },
    });
  } catch (error) {
    console.error('Cancel subscription error:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to cancel subscription',
    });
  }
};

/**
 * Paystack webhook — recurring billing lifecycle
 */
exports.paystackWebhook = async (req, res) => {
  try {
    const signature = req.headers['x-paystack-signature'];
    const rawBody = req.body;

    if (!verifyWebhookSignature(rawBody, signature)) {
      return res.status(401).send('Invalid signature');
    }

    const event = JSON.parse(rawBody.toString());
    const { event: eventType, data } = event;

    if (eventType === 'charge.success') {
      const transaction = data;
      if (!transaction?.reference) {
        return res.status(400).send('Missing reference');
      }

      let companyId = transaction.metadata?.company_id;

      if (!companyId && transaction.subscription?.subscription_code) {
        const sub = await Subscription.findOne({
          where: { paystackSubscriptionCode: transaction.subscription.subscription_code },
        });
        companyId = sub?.companyId;
      }

      if (!companyId) {
        console.warn('Paystack charge.success without company context:', transaction.reference);
        return res.status(200).send('No company metadata');
      }

      await fulfillPayment({
        companyId: parseInt(companyId, 10),
        paystackReference: transaction.reference,
        paystackAmount: transaction.amount,
        paystackCurrency: transaction.currency,
        channel: transaction.channel,
        paidAt: transaction.paid_at,
        transaction,
      });

      if (transaction.metadata?.billing_type !== 'lifetime') {
        const paystackSubscriptionCode = await resolvePaystackSubscriptionCode(transaction);
        if (paystackSubscriptionCode) {
          await linkPaystackSubscription({
            companyId: parseInt(companyId, 10),
            paystackSubscriptionCode,
            transaction,
          });
        }
      }

      return res.status(200).send('OK');
    }

    if (eventType === 'subscription.create') {
      await handleSubscriptionCreated(data);
      return res.status(200).send('OK');
    }

    if (eventType === 'subscription.disable' || eventType === 'subscription.not_renew') {
      const code = data?.subscription_code || data?.code;
      if (code) {
        await handleSubscriptionDisabled(code);
      }
      return res.status(200).send('OK');
    }

    if (eventType === 'invoice.payment_failed') {
      const subCode = data?.subscription?.subscription_code;
      if (subCode) {
        const sub = await Subscription.findOne({
          where: { paystackSubscriptionCode: subCode },
        });
        if (sub) {
          await handlePaymentFailed({
            companyId: sub.companyId,
            paystackSubscriptionCode: subCode,
          });
        }
      }
      return res.status(200).send('OK');
    }

    return res.status(200).send('Ignored');
  } catch (error) {
    console.error('Paystack webhook error:', error);
    res.status(500).send('Webhook processing failed');
  }
};

/**
 * Support-only: enable or disable hidden lifetime license offer for a company.
 * Not exposed in marketing UI — requires X-Support-Key header.
 */
exports.setLifetimeOffer = async (req, res) => {
  try {
    const { companyId } = req.params;
    const { enabled, priceOverrides } = req.body;

    if (typeof enabled !== 'boolean') {
      return res.status(400).json({
        success: false,
        message: 'enabled (boolean) is required',
      });
    }

    const company = await Company.findByPk(companyId);
    if (!company) {
      return res.status(404).json({
        success: false,
        message: 'Company not found',
      });
    }

    if (company.billingType === 'lifetime') {
      return res.status(400).json({
        success: false,
        message: 'Company already has an active lifetime license',
      });
    }

    const settings = { ...(company.settings || {}) };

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
      message: enabled
        ? 'Lifetime license offer enabled for this company'
        : 'Lifetime license offer disabled for this company',
      data: {
        companyId: company.id,
        companyName: company.name,
        lifetimeOfferEnabled: enabled,
        lifetimeAmount: enabled ? getLifetimeAmount(company) : null,
        currency: company.currency,
      },
    });
  } catch (error) {
    console.error('Set lifetime offer error:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to update lifetime offer',
    });
  }
};

/**
 * Activate subscription after payment (legacy manual reference — prefer Paystack flow)
 */
exports.activateSubscription = async (req, res) => {
  const t = await sequelize.transaction();
  
  try {
    const { companyId } = req.params;
    const { paymentReference, paymentMethod } = req.body;

    const company = await Company.findByPk(companyId);
    if (!company) {
      return res.status(404).json({ 
        success: false, 
        message: 'Company not found' 
      });
    }

    if (req.user?.companyId && parseInt(companyId, 10) !== req.user.companyId) {
      return res.status(403).json({
        success: false,
        message: 'Access denied to this company',
      });
    }

    const { pricing } = getPricingForCompany(company);
    const amount = pricing[company.subscriptionPlan][company.billingCycle];

    // Set subscription dates
    const now = new Date();
    const periodEnd = new Date();
    if (company.billingCycle === 'yearly') {
      periodEnd.setFullYear(periodEnd.getFullYear() + 1);
    } else {
      periodEnd.setMonth(periodEnd.getMonth() + 1);
    }

    // Create subscription record
    const subscription = await Subscription.create({
      companyId: company.id,
      plan: company.subscriptionPlan,
      billingCycle: company.billingCycle,
      status: 'active',
      currency: company.currency,
      amount,
      currentPeriodStart: now,
      currentPeriodEnd: periodEnd
    }, { transaction: t });

    // Create payment record
    await Payment.create({
      companyId: company.id,
      subscriptionId: subscription.id,
      amount,
      currency: company.currency,
      status: 'successful',
      paymentMethod,
      paystackReference: paymentReference,
      description: `${company.subscriptionPlan} plan - ${company.billingCycle}`,
      periodStart: now,
      periodEnd,
      paidAt: now
    }, { transaction: t });

    // Update company subscription status
    await company.update({
      subscriptionStatus: 'active',
      subscriptionStartDate: now,
      subscriptionEndDate: periodEnd
    }, { transaction: t });

    await t.commit();

    res.json({
      success: true,
      message: 'Subscription activated successfully',
      data: {
        subscriptionId: subscription.id,
        status: 'active',
        plan: company.subscriptionPlan,
        currentPeriodEnd: periodEnd
      }
    });

  } catch (error) {
    await t.rollback();
    console.error('Activate subscription error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to activate subscription',
      error: error.message 
    });
  }
};

/**
 * Get payment history
 */
exports.getPaymentHistory = async (req, res) => {
  try {
    const { companyId } = req.params;
    const { page = 1, limit = 20 } = req.query;

    const offset = (page - 1) * limit;

    const { count, rows: payments } = await Payment.findAndCountAll({
      where: { companyId },
      order: [['createdAt', 'DESC']],
      limit: parseInt(limit),
      offset: parseInt(offset)
    });

    res.json({
      success: true,
      data: {
        payments,
        pagination: {
          total: count,
          page: parseInt(page),
          limit: parseInt(limit),
          totalPages: Math.ceil(count / limit)
        }
      }
    });

  } catch (error) {
    console.error('Get payment history error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to fetch payment history',
      error: error.message 
    });
  }
};

/**
 * Check if company has access to a feature
 */
exports.checkFeatureAccess = async (req, res) => {
  try {
    const { companyId, feature } = req.params;

    const company = await Company.findByPk(companyId, {
      attributes: ['features', 'subscriptionStatus']
    });

    if (!company) {
      return res.status(404).json({ 
        success: false, 
        message: 'Company not found' 
      });
    }

    // Check if subscription is active or trialing
    if (!['active', 'trialing'].includes(company.subscriptionStatus)) {
      return res.json({
        success: true,
        data: {
          hasAccess: false,
          reason: 'Subscription is not active'
        }
      });
    }

    const hasAccess = company.features && company.features[feature] === true;

    res.json({
      success: true,
      data: {
        hasAccess,
        reason: hasAccess ? null : 'Feature not included in current plan'
      }
    });

  } catch (error) {
    console.error('Check feature access error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to check feature access',
      error: error.message 
    });
  }
};

