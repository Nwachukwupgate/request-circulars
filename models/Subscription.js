const { DataTypes, Model } = require('sequelize');
const sequelize = require('../config/sequelizeConfig');

class Subscription extends Model {}

Subscription.init({
  companyId: {
    type: DataTypes.INTEGER,
    allowNull: false,
    references: {
      model: 'Companies',
      key: 'id'
    }
  },
  plan: {
    type: DataTypes.ENUM('starter', 'professional', 'enterprise'),
    allowNull: false,
  },
  billingCycle: {
    type: DataTypes.ENUM('monthly', 'yearly'),
    allowNull: false,
  },
  status: {
    type: DataTypes.ENUM('active', 'cancelled', 'past_due', 'expired'),
    allowNull: false,
    defaultValue: 'active'
  },
  currency: {
    type: DataTypes.STRING(3),
    allowNull: false,
    comment: 'NGN, USD, or GBP'
  },
  amount: {
    type: DataTypes.DECIMAL(12, 2),
    allowNull: false,
    comment: 'Amount charged per billing cycle'
  },
  currentPeriodStart: {
    type: DataTypes.DATE,
    allowNull: false,
  },
  currentPeriodEnd: {
    type: DataTypes.DATE,
    allowNull: false,
  },
  cancelledAt: {
    type: DataTypes.DATE,
    allowNull: true,
  },
  cancelReason: {
    type: DataTypes.TEXT,
    allowNull: true,
  },
  // Payment provider references
  stripeSubscriptionId: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  paystackSubscriptionCode: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  // Metadata
  metadata: {
    type: DataTypes.JSONB,
    allowNull: true,
  }
}, {
  sequelize,
  modelName: 'Subscription',
  tableName: 'Subscriptions',
  timestamps: true,
});

module.exports = Subscription;

