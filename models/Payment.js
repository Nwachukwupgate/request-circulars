const { DataTypes, Model } = require('sequelize');
const sequelize = require('../config/sequelizeConfig');

class Payment extends Model {}

Payment.init({
  companyId: {
    type: DataTypes.INTEGER,
    allowNull: false,
    references: {
      model: 'Companies',
      key: 'id'
    }
  },
  subscriptionId: {
    type: DataTypes.INTEGER,
    allowNull: true,
    references: {
      model: 'Subscriptions',
      key: 'id'
    }
  },
  amount: {
    type: DataTypes.DECIMAL(12, 2),
    allowNull: false,
  },
  currency: {
    type: DataTypes.STRING(3),
    allowNull: false,
  },
  status: {
    type: DataTypes.ENUM('pending', 'successful', 'failed', 'refunded'),
    allowNull: false,
    defaultValue: 'pending'
  },
  paymentMethod: {
    type: DataTypes.ENUM('card', 'bank_transfer', 'paystack', 'stripe'),
    allowNull: true,
  },
  // Payment provider references
  stripePaymentIntentId: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  paystackReference: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  // Invoice details
  invoiceNumber: {
    type: DataTypes.STRING,
    allowNull: true,
    unique: true,
  },
  invoiceUrl: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  // Description
  description: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  // Billing period this payment covers
  periodStart: {
    type: DataTypes.DATE,
    allowNull: true,
  },
  periodEnd: {
    type: DataTypes.DATE,
    allowNull: true,
  },
  paidAt: {
    type: DataTypes.DATE,
    allowNull: true,
  },
  // Metadata for additional info
  metadata: {
    type: DataTypes.JSONB,
    allowNull: true,
  }
}, {
  sequelize,
  modelName: 'Payment',
  tableName: 'Payments',
  timestamps: true,
});

module.exports = Payment;

