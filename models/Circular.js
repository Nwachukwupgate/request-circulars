const { DataTypes } = require('sequelize');
const sequelize = require('../config/sequelizeConfig');

const Circular = sequelize.define('Circular', {
  title: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  eventName: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  body: {
    type: DataTypes.TEXT,
    allowNull: false,
  },
  attachment: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  targetType: {
    type: DataTypes.ENUM('company', 'department', 'role', 'individual'),
    allowNull: false,
  },
  target: {
    type: DataTypes.ARRAY(DataTypes.STRING), // e.g. ['HR', 'Finance'] or user IDs
    allowNull: true,
  },
});

module.exports = Circular;
