const { DataTypes } = require('sequelize');
const sequelize = require('../config/sequelizeConfig');
const Circular = require('./Circular');

const Response = sequelize.define('Response', {
  name: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  message: {
    type: DataTypes.TEXT,
    allowNull: false,
  },
  department: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  role: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  respondedAt: {
    type: DataTypes.DATE,
    defaultValue: DataTypes.NOW,
  },
});

// Association
Circular.hasMany(Response, { foreignKey: 'circularId', as: 'responses' });
Response.belongsTo(Circular, { foreignKey: 'circularId', as: 'circular' });

module.exports = Response;
