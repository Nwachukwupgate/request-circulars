const { DataTypes, Model } = require('sequelize');
const sequelize = require('../config/sequelizeConfig');

class KPITemplate extends Model {}

KPITemplate.init({
  title: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  description: DataTypes.TEXT,
  departmentId: {
    type: DataTypes.INTEGER,
    allowNull: false,
  },
  metricType: {
    type: DataTypes.ENUM('count', 'percentage', 'score'),
    allowNull: false,
  },
  createdBy: {
    type: DataTypes.INTEGER,
    allowNull: false,
  },
  assignmentCount: {
    type: DataTypes.INTEGER,
    allowNull: false,
    defaultValue: 0,
  },
}, {
  sequelize,
  modelName: 'KPITemplate',
  tableName: 'KPI_Templates',
  timestamps: true,
});

module.exports = KPITemplate;
