const { DataTypes } = require('sequelize');
const sequelize = require('../config/sequelizeConfig');
const Department = require('./Department');
const Role = require('./Role')


const User = sequelize.define('User', {
  firstName: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  surname: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  email: {
    type: DataTypes.STRING,
    allowNull: false,
    unique: true,
  },
  password: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  departmentId: {
    type: DataTypes.INTEGER,
    allowNull: true,
  },
  roleId: {
    type: DataTypes.INTEGER,
    allowNull: true,
  },
  employeeType: {
    type: DataTypes.ENUM('staff', 'contract'),
    allowNull: false,
  },
});

// Define associations
User.belongsTo(Department, { foreignKey: 'departmentId', as: 'department' });
User.belongsTo(Role, { foreignKey: 'roleId', as: 'role' });

module.exports = User;
