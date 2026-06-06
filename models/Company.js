const { DataTypes, Model } = require('sequelize');
const sequelize = require('../config/sequelizeConfig');

class Company extends Model {}

Company.init({
  name: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  slug: {
    type: DataTypes.STRING,
    allowNull: false,
    unique: true,
    comment: 'URL-friendly identifier for the company (e.g., acme-corp)'
  },
  email: {
    type: DataTypes.STRING,
    allowNull: false,
    comment: 'Primary contact email for the company'
  },
  phone: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  address: {
    type: DataTypes.TEXT,
    allowNull: true,
  },
  logo: {
    type: DataTypes.STRING,
    allowNull: true,
    comment: 'URL to company logo'
  },
  website: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  industry: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  size: {
    type: DataTypes.ENUM('1-10', '11-50', '51-200', '201-500', '500+'),
    allowNull: true,
  },
  country: {
    type: DataTypes.STRING(2),
    allowNull: true,
    comment: 'ISO country code'
  },
  timezone: {
    type: DataTypes.STRING,
    allowNull: true,
    defaultValue: 'UTC'
  },
  currency: {
    type: DataTypes.STRING(3),
    allowNull: false,
    defaultValue: 'USD',
    comment: 'Currency for billing (NGN, USD, GBP)'
  },
  // Subscription & Trial
  subscriptionPlan: {
    type: DataTypes.ENUM('starter', 'professional', 'enterprise'),
    allowNull: false,
    defaultValue: 'starter'
  },
  subscriptionStatus: {
    type: DataTypes.ENUM('trialing', 'active', 'past_due', 'cancelled', 'expired'),
    allowNull: false,
    defaultValue: 'trialing'
  },
  trialStartDate: {
    type: DataTypes.DATE,
    allowNull: true,
  },
  trialEndDate: {
    type: DataTypes.DATE,
    allowNull: true,
  },
  subscriptionStartDate: {
    type: DataTypes.DATE,
    allowNull: true,
  },
  subscriptionEndDate: {
    type: DataTypes.DATE,
    allowNull: true,
    comment: 'Current billing period end date'
  },
  billingCycle: {
    type: DataTypes.ENUM('monthly', 'yearly'),
    allowNull: false,
    defaultValue: 'monthly'
  },
  billingType: {
    type: DataTypes.ENUM('recurring', 'lifetime'),
    allowNull: false,
    defaultValue: 'recurring',
    comment: 'recurring = Paystack subscription; lifetime = one-time perpetual license',
  },
  lifetimeOfferEnabled: {
    type: DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: false,
    comment: 'Support-granted flag — allows hidden lifetime checkout for selected companies',
  },
  lifetimePurchasedAt: {
    type: DataTypes.DATE,
    allowNull: true,
  },
  // Limits based on plan
  maxUsers: {
    type: DataTypes.INTEGER,
    allowNull: false,
    defaultValue: 15,
    comment: 'Maximum users allowed based on plan'
  },
  maxDepartments: {
    type: DataTypes.INTEGER,
    allowNull: false,
    defaultValue: 3,
    comment: 'Maximum departments allowed (null = unlimited)'
  },
  // Feature flags
  features: {
    type: DataTypes.JSONB,
    allowNull: true,
    defaultValue: {
      kpiManagement: false,
      apiAccess: false,
      advancedAnalytics: false,
      customWorkflows: false,
      auditLogs: false,
      sso: false,
      aiInsights: false
    }
  },
  // Settings
  settings: {
    type: DataTypes.JSONB,
    allowNull: true,
    defaultValue: {
      allowUserRegistration: false,
      requireEmailVerification: true,
      defaultDepartmentId: null,
      defaultRoleId: null
    }
  },
  isActive: {
    type: DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: true,
  },
  // Payment info (for integration with payment providers)
  stripeCustomerId: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  paystackCustomerId: {
    type: DataTypes.STRING,
    allowNull: true,
  },
}, {
  sequelize,
  modelName: 'Company',
  tableName: 'Companies',
  timestamps: true,
  hooks: {
    beforeCreate: (company) => {
      // Set trial dates if not provided
      if (!company.trialStartDate) {
        company.trialStartDate = new Date();
      }
      if (!company.trialEndDate) {
        const trialEnd = new Date();
        trialEnd.setDate(trialEnd.getDate() + 14); // 14-day trial
        company.trialEndDate = trialEnd;
      }
    }
  }
});

module.exports = Company;

