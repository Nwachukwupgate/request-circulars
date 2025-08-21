const { DataTypes, Model } = require('sequelize');
const sequelize = require('../config/sequelizeConfig');

class KPIReport extends Model {}

KPIReport.init({
  staffId: {
    type: DataTypes.INTEGER,
    allowNull: false,
  },
  kpiTemplateId: {
    type: DataTypes.INTEGER,
    allowNull: false,
  },
  kpiAssignmentId: {
    type: DataTypes.INTEGER,
    allowNull: false,
  },
  actualValue: {
    type: DataTypes.FLOAT,
    allowNull: false,
  },
  period: {
    type: DataTypes.ENUM('daily', 'weekly', 'monthly', 'quarterly'),
    allowNull: false,
  },
  reportDate: {
    type: DataTypes.DATE,
    defaultValue: DataTypes.NOW,
  },
  notes: {
    type: DataTypes.TEXT,
    allowNull: true,
  }
}, {
  sequelize,
  modelName: 'KPIReport',
  tableName: 'KPI_Reports',
  timestamps: true,
});

module.exports = KPIReport;
