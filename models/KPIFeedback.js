const { DataTypes, Model } = require('sequelize');
const sequelize = require('../config/sequelizeConfig');

class KPIFeedback extends Model {}

KPIFeedback.init({
  reportId: {
    type: DataTypes.INTEGER,
    allowNull: false,
  },
  systemFeedback: DataTypes.TEXT,
  managerComment: DataTypes.TEXT,
  recommendation: DataTypes.TEXT,
}, {
  sequelize,
  modelName: 'KPIFeedback',
  tableName: 'KPI_Feedback',
  timestamps: true,
});

module.exports = KPIFeedback;
