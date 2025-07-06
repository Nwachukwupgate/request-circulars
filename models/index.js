const sequelize = require('../config/sequelizeConfig');
const User = require('./User');
const Department = require('./Department');
const Role = require('./Role');
const Request = require('./Request');
const Response = require('./Response');
const RequestApprover = require('./RequestApprover');

// Define associations

// Department associations
Department.hasMany(User, { foreignKey: 'departmentId', as: 'users' });
Department.hasMany(Request, { foreignKey: 'departmentId', as: 'requests' });

// Role associations
Role.hasMany(User, { foreignKey: 'roleId', as: 'users' });
Role.hasMany(Request, { foreignKey: 'roleId', as: 'requests' });
Role.hasMany(RequestApprover, { foreignKey: 'roleId' });

// User associations
User.belongsTo(Department, { foreignKey: 'departmentId', as: 'department' });
User.belongsTo(Role, { foreignKey: 'roleId', as: 'role' });
User.hasMany(Request, { foreignKey: 'userId', as: 'requests' });

// Request associations
Request.belongsTo(User, { foreignKey: 'userId', as: 'user' });
Request.belongsTo(Department, { foreignKey: 'departmentId', as: 'requestDepartment' });
Request.belongsTo(Role, { foreignKey: 'roleId', as: 'role' });
Request.hasMany(RequestApprover, { foreignKey: 'requestId', as: 'approvers' });

RequestApprover.belongsTo(Request, { foreignKey: 'requestId' });
RequestApprover.belongsTo(Role, { foreignKey: 'roleId' });
RequestApprover.belongsTo(User, { foreignKey: 'userId', as: 'user' });

module.exports = {
  sequelize,
  User,
  Department,
  Role,
  Request,
  Response,
  RequestApprover
};

