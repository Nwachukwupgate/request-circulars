const { DataTypes, Model } = require('sequelize');
const sequelize = require('../config/sequelizeConfig');

class Department extends Model {}

Department.init({
  name: {
    type: DataTypes.STRING,
    allowNull: false,
  },
}, {
  sequelize,
  modelName: 'Department',
  tableName: 'Departments',
  timestamps: true,
});

module.exports = Department;
