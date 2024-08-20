const { DataTypes } = require('sequelize');
const sequelize = require('../config/sequelizeConfig');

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

module.exports = User;
