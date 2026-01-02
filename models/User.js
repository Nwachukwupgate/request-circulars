const { DataTypes, Model } = require('sequelize');
const sequelize = require('../config/sequelizeConfig');

class User extends Model {}

User.init({
  companyId: {
    type: DataTypes.INTEGER,
    allowNull: true,
    references: {
      model: 'Companies',
      key: 'id'
    },
    comment: 'Tenant/Company this user belongs to'
  },
  firstName: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  surname: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  email: {
    type: DataTypes.STRING,
    allowNull: false,
    unique: true,
  },
  password: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  isCompanyAdmin: {
    type: DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: false,
    comment: 'Whether this user is the admin of their company'
  },
  departmentId: {
    type: DataTypes.INTEGER,
    allowNull: true,
  },
  roleId: {
    type: DataTypes.INTEGER,
    allowNull: true,
  },
  employeeType: {
    type: DataTypes.ENUM('staff', 'contract'),
    allowNull: false,
  },
  // New profile fields
  profileImage: {
    type: DataTypes.STRING,
    allowNull: true,
    comment: 'URL to profile image'
  },
  phone: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  bio: {
    type: DataTypes.TEXT,
    allowNull: true,
  },
  location: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  jobTitle: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  // User notification settings
  settings: {
    type: DataTypes.JSONB,
    allowNull: true,
    defaultValue: {
      emailOnCircular: true,
      emailOnRequest: true,
      emailOnKpiAssigned: true,
      emailOnKpiReminder: true,
      emailOnFeedback: true,
      pushNotifications: true,
      weeklyDigest: false,
      darkMode: false
    }
  },
  lastActiveAt: {
    type: DataTypes.DATE,
    allowNull: true,
  }
}, {
  sequelize,
  modelName: 'User',
  tableName: 'Users',
  timestamps: true,
});

module.exports = User;
