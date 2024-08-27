const { DataTypes } = require('sequelize');
const sequelize = require('../config/sequelizeConfig');
const User = require('./User')

const Role = sequelize.define('Role', {
  name: {
    type: DataTypes.STRING,
    allowNull: false,
    unique: true,
  },
});

// Define reverse association
// Role.hasMany(User, { foreignKey: 'roleId', as: 'users' });

module.exports = Role;
