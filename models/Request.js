const { DataTypes } = require('sequelize');
const sequelize = require('../config/sequelizeConfig');

const Request = sequelize.define('Request', {
  itemName: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  itemDescription: {
    type: DataTypes.TEXT,
    allowNull: false,
  },
  amount: {
    type: DataTypes.FLOAT,
    allowNull: false,
  },
  dateNeeded: {
    type: DataTypes.DATE,
    allowNull: false,
  },
  imageUrl: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  status: {
    type: DataTypes.ENUM('pending', 'approved', 'rejected', 'paid'),
    defaultValue: 'pending',
  },
});

module.exports = Request;
