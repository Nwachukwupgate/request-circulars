const { DataTypes, Model } = require('sequelize');
const sequelize = require('../config/sequelizeConfig');

class RequestApprover extends Model {}

RequestApprover.init({
  requestId: {
    type: DataTypes.INTEGER,
    references: {
      model: 'Requests',
      key: 'id'
    },
    allowNull: false
  },
  roleId: {
    type: DataTypes.INTEGER,
    references: {
      model: 'Roles',
      key: 'id'
    },
    allowNull: false
  },
  userId: {
    type: DataTypes.INTEGER, // the user who is approving the request
    allowNull: false,
    references: {
      model: 'Users', // or 'users', depending on your naming
      key: 'id',
    },
  },
  approvalStatus: {
    type: DataTypes.ENUM('pending', 'approved', 'rejected'),
    defaultValue: 'pending'
  },
  comment: {
    type: DataTypes.STRING,
    allowNull: true
  },
  approvedAt: {
    type: DataTypes.DATE,
    allowNull: true
  }
}, {
  sequelize,
  modelName: 'RequestApprover',
  tableName: 'RequestApprovers',
  timestamps: true
});

module.exports = RequestApprover;
