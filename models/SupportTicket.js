const { DataTypes, Model } = require('sequelize');
const sequelize = require('../config/sequelizeConfig');

class SupportTicket extends Model {}

SupportTicket.init(
  {
    companyId: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
    userId: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
    contactEmail: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    contactName: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    subject: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    category: {
      type: DataTypes.ENUM('billing', 'technical', 'complaint', 'feature', 'other'),
      allowNull: false,
      defaultValue: 'other',
    },
    priority: {
      type: DataTypes.ENUM('low', 'medium', 'high', 'urgent'),
      allowNull: false,
      defaultValue: 'medium',
    },
    status: {
      type: DataTypes.ENUM('open', 'in_progress', 'waiting', 'resolved', 'closed'),
      allowNull: false,
      defaultValue: 'open',
    },
    assignedTo: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    metadata: {
      type: DataTypes.JSONB,
      allowNull: true,
    },
  },
  {
    sequelize,
    modelName: 'SupportTicket',
    tableName: 'SupportTickets',
    timestamps: true,
  }
);

module.exports = SupportTicket;
