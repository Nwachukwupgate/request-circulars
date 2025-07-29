const { Model, DataTypes } = require('sequelize');
const sequelize = require('../config/sequelizeConfig');

class RecommendedResource extends Model {}

RecommendedResource.init({
  title: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  description: {
    type: DataTypes.TEXT,
    allowNull: true,
  },
  url: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  type: {
    type: DataTypes.ENUM('course', 'article', 'book', 'video', 'tool', 'other'),
    allowNull: false,
  },
  suggestedForKpiId: {
    type: DataTypes.INTEGER,
    allowNull: true, // Optional - can be tied to a KPI Template
  },
  suggestedForDepartmentId: {
    type: DataTypes.INTEGER,
    allowNull: true,
  },
  suggestedForRoleId: {
    type: DataTypes.INTEGER,
    allowNull: true,
  },
  systemRecommended: {
    type: DataTypes.BOOLEAN,
    defaultValue: false,
  },
  createdBy: {
    type: DataTypes.INTEGER, // User ID of admin/HOD who created it
    allowNull: true,
  },
}, {
  sequelize,
  modelName: 'RecommendedResource',
  tableName: 'RecommendedResources',
  timestamps: true,
});

module.exports = RecommendedResource;
