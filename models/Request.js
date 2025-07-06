const { DataTypes, Model } = require('sequelize');
const sequelize = require('../config/sequelizeConfig');

class Request extends Model {}

Request.init({
  requestType: {
    type: DataTypes.ENUM(
      'financial',
      'it_support',
      'leave_hr',
      'procurement',
      'general_admin'
    ),
    allowNull: false,
  },

  title: DataTypes.STRING,
  description: DataTypes.TEXT,
  dateNeeded: DataTypes.DATE,
  attachment: DataTypes.STRING,

  // Financial
  amount: DataTypes.FLOAT,
  vendor: DataTypes.STRING,
  paymentMethod: DataTypes.STRING,
  supportingDocuments: DataTypes.STRING,

  // IT Support
  issueTitle: DataTypes.STRING,
  urgencyLevel: DataTypes.ENUM('low', 'medium', 'high'),
  deviceName: DataTypes.STRING,
  location: DataTypes.STRING,
  requestedItem: DataTypes.STRING,

  // Leave / HR
  employeeName: DataTypes.STRING,
  leaveType: DataTypes.STRING,
  startDate: DataTypes.DATE,
  endDate: DataTypes.DATE,
  reason: DataTypes.TEXT,
  supervisorName: DataTypes.STRING,

  // Procurement
  itemName: DataTypes.STRING,
  quantity: DataTypes.INTEGER,
  preferredVendor: DataTypes.STRING,
  expectedDeliveryDate: DataTypes.DATE,
  justification: DataTypes.TEXT,

  // General Admin
  requestTitle: DataTypes.STRING,
  department: DataTypes.STRING,

  finalStatus: {
    type: DataTypes.ENUM('pending', 'approved', 'rejected'),
    defaultValue: 'pending',
    allowNull: false,
  },

  comment: DataTypes.STRING,

  // Foreign Keys
  userId: {
    type: DataTypes.INTEGER,
    allowNull: false,
  },
  departmentId: {
    type: DataTypes.INTEGER,
    allowNull: false,
  },
  roleId: {
    type: DataTypes.INTEGER,
    allowNull: false,
  },
}, {
  sequelize,
  modelName: 'Request',
  tableName: 'Requests',
  timestamps: true,
});

module.exports = Request;
