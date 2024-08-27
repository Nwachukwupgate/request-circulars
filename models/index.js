const Sequelize = require('sequelize');
const sequelize = require('../config/sequelizeConfig');

const User = require('./User');
const Department = require('./Department');
const Role = require('./Role')

// Define associations
Department.hasMany(User, { foreignKey: 'departmentId', as: 'users' });
Role.hasMany(User, { foreignKey: 'roleId', as: 'users' });
User.belongsTo(Department, { foreignKey: 'departmentId', as: 'department' });

module.exports = {
  sequelize,
  User,
  Department,
  Role
};
