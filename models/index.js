const sequelize = require('../config/sequelizeConfig');
const User = require('./User');
const Department = require('./Department');
const Role = require('./Role');
const Request = require('./Request');
const Response = require('./Response');

// Define associations

// Department associations
Department.hasMany(User, { foreignKey: 'departmentId', as: 'users' });
Department.hasMany(Request, { foreignKey: 'departmentId', as: 'requests' });

// Role associations
Role.hasMany(User, { foreignKey: 'roleId', as: 'users' });
Role.hasMany(Request, { foreignKey: 'roleId', as: 'requests' });

// User associations
User.belongsTo(Department, { foreignKey: 'departmentId', as: 'department' });
User.belongsTo(Role, { foreignKey: 'roleId', as: 'role' });
User.hasMany(Request, { foreignKey: 'userId', as: 'requests' });

// Request associations
Request.belongsTo(User, { foreignKey: 'userId', as: 'user' });
Request.belongsTo(Department, { foreignKey: 'departmentId', as: 'requestDepartment' });
Request.belongsTo(Role, { foreignKey: 'roleId', as: 'role' });

module.exports = {
  sequelize,
  User,
  Department,
  Role,
  Request,
  Response
};

