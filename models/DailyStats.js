const { Model, DataTypes } = require('sequelize');
const sequelize = require('../config/sequelizeConfig');

class DailyStats extends Model {}

DailyStats.init(
  {
    date: {
      type: DataTypes.DATEONLY,
      allowNull: false,
      unique: true,
    },
    totalEmployees: {
      type: DataTypes.INTEGER,
      defaultValue: 0,
    },
    totalRejectedRequests: {
      type: DataTypes.INTEGER,
      defaultValue: 0,
    },
    totalApprovedRequests: {
      type: DataTypes.INTEGER,
      defaultValue: 0,
    },
    totalCirculars: {
      type: DataTypes.INTEGER,
      defaultValue: 0,
    },
  },
  {
    sequelize,
    modelName: 'DailyStats',
    tableName: 'DailyStats',
  }
);

module.exports = DailyStats;
