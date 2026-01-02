const { Company, Subscription, Payment, User, Department, Role, sequelize } = require('../models');
const bcrypt = require('bcryptjs');

// Pricing configuration
const PRICING = {
  NGN: {
    starter: { monthly: 50000, yearly: 480000 },
    professional: { monthly: 120000, yearly: 1150000 },
    enterprise: { monthly: 250000, yearly: 2400000 }
  },
  USD: {
    starter: { monthly: 250, yearly: 2400 },
    professional: { monthly: 500, yearly: 4800 },
    enterprise: { monthly: 1000, yearly: 9600 }
  },
  GBP: {
    starter: { monthly: 250, yearly: 2400 },
    professional: { monthly: 500, yearly: 4800 },
    enterprise: { monthly: 1000, yearly: 9600 }
  }
};

// Plan limits
const PLAN_LIMITS = {
  starter: {
    maxUsers: 15,
    maxDepartments: 3,
    features: {
      kpiManagement: false,
      apiAccess: false,
      advancedAnalytics: false,
      customWorkflows: false,
      auditLogs: false,
      sso: false,
      aiInsights: false
    }
  },
  professional: {
    maxUsers: 50,
    maxDepartments: null, // unlimited
    features: {
      kpiManagement: true,
      apiAccess: false,
      advancedAnalytics: true,
      customWorkflows: true,
      auditLogs: true,
      sso: false,
      aiInsights: false
    }
  },
  enterprise: {
    maxUsers: null, // unlimited
    maxDepartments: null, // unlimited
    features: {
      kpiManagement: true,
      apiAccess: true,
      advancedAnalytics: true,
      customWorkflows: true,
      auditLogs: true,
      sso: true,
      aiInsights: true
    }
  }
};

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

    // Determine currency based on country
    const africanCountries = ['NG', 'GH', 'KE', 'ZA', 'EG', 'MA', 'TZ', 'UG', 'RW', 'ET'];
    const ukCountries = ['GB', 'UK'];
    
    let currency = 'USD';
    if (africanCountries.includes(country)) {
      currency = 'NGN';
    } else if (ukCountries.includes(country)) {
      currency = 'GBP';
    }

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

    const company = await Company.findByPk(companyId, {
      attributes: [
        'id', 'name', 'subscriptionPlan', 'subscriptionStatus',
        'trialStartDate', 'trialEndDate', 'subscriptionStartDate',
        'subscriptionEndDate', 'billingCycle', 'currency',
        'maxUsers', 'maxDepartments', 'features'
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

    // Get pricing for upgrade
    const pricing = PRICING[company.currency] || PRICING.USD;

    res.json({
      success: true,
      data: {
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
        pricing
      }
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

    const planLimits = PLAN_LIMITS[plan];
    const pricing = PRICING[company.currency] || PRICING.USD;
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
 * Activate subscription after payment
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

    const pricing = PRICING[company.currency] || PRICING.USD;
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

