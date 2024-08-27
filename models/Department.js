const { DataTypes } = require('sequelize');
const sequelize = require('../config/sequelizeConfig');
const User = require('./User')

const Department = sequelize.define('Department', {
  name: {
    type: DataTypes.STRING,
    allowNull: false,
    unique: true,
  },
});

// Define reverse association
// Department.hasMany(User, { foreignKey: 'departmentId', as: 'users' });


module.exports = Department;
