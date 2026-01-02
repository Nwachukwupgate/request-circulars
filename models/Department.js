const { DataTypes, Model } = require('sequelize');
const sequelize = require('../config/sequelizeConfig');

class Department extends Model {}

Department.init({
  companyId: {
    type: DataTypes.INTEGER,
    allowNull: true,
    references: {
      model: 'Companies',
      key: 'id'
    },
    comment: 'Tenant/Company this department belongs to'
  },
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
