const { DataTypes } = require('sequelize');
const sequelize = require('../config/sequelizeConfig');

const Circular = sequelize.define('Circular', {
  title: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  description: {
    type: DataTypes.TEXT,
    allowNull: false,
  },
  targetType: {
    type: DataTypes.ENUM('all', 'department', 'specific'),
    allowNull: false,
  },
  targetId: {
    type: DataTypes.INTEGER,
    allowNull: true,
  },
});

module.exports = Circular;
