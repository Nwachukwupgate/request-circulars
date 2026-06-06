const { DataTypes, Model } = require('sequelize');
const sequelize = require('../config/sequelizeConfig');

class SupportMessage extends Model {}

SupportMessage.init(
  {
    ticketId: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    authorType: {
      type: DataTypes.ENUM('support', 'customer'),
      allowNull: false,
      defaultValue: 'support',
    },
    authorName: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    message: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
    isInternal: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },
  },
  {
    sequelize,
    modelName: 'SupportMessage',
    tableName: 'SupportMessages',
    timestamps: true,
  }
);

module.exports = SupportMessage;
