const { DataTypes, Model } = require('sequelize');
const sequelize = require('../config/sequelizeConfig');

class PaystackPlan extends Model {}

PaystackPlan.init(
  {
    planKey: {
      type: DataTypes.STRING,
      allowNull: false,
      unique: true,
      comment: 'e.g. NGN_professional_monthly',
    },
    paystackPlanCode: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    currency: {
      type: DataTypes.STRING(3),
      allowNull: false,
    },
    plan: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    billingCycle: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    amount: {
      type: DataTypes.DECIMAL(12, 2),
      allowNull: false,
    },
  },
  {
    sequelize,
    modelName: 'PaystackPlan',
    tableName: 'PaystackPlans',
    timestamps: true,
  }
);

module.exports = PaystackPlan;
