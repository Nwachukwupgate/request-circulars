const { DataTypes, Model } = require('sequelize');
const sequelize = require('../config/sequelizeConfig');

class KPIAssignment extends Model {}

KPIAssignment.init({
  staffId: {
    type: DataTypes.INTEGER,
    allowNull: false,
  },
  kpiTemplateId: {
    type: DataTypes.INTEGER,
    allowNull: false,
  },
  targetValue: {
    type: DataTypes.FLOAT,
    allowNull: false,
  },
  assignedAt: {
    type: DataTypes.DATE,
    defaultValue: DataTypes.NOW,
  },
  priorityLevel: {
    type: DataTypes.ENUM('high', 'medium', 'low'),
    allowNull: true,
    defaultValue: 'medium',
  },
  description: {
    type: DataTypes.TEXT,
    allowNull: true,
  },
  dueDate: {
    type: DataTypes.DATE,
    allowNull: true, // or false if mandatory
  },
  status: {
    type: DataTypes.ENUM('pending', 'in_progress', 'completed', 'overdue'),
    allowNull: true,
    defaultValue: 'pending',
  },
  assignedBy: {
    type: DataTypes.INTEGER,
    allowNull: false, // If always required
  },
}, {
  sequelize,
  modelName: 'KPIAssignment',
  tableName: 'KPI_Assignments',
  timestamps: true,
});

module.exports = KPIAssignment;
