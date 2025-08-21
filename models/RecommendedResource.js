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
    type: DataTypes.ENUM('course', 'article', 'book', 'video', 'tool', 'podcast', 'tutorial', 'webinar', 'other'),
    allowNull: false,
  },
  category: {
    type: DataTypes.STRING, // e.g., 'time-management', 'technical-skills', 'communication'
    allowNull: true,
  },
  difficulty: {
    type: DataTypes.ENUM('beginner', 'intermediate', 'advanced'),
    allowNull: true,
  },
  estimatedDuration: {
    type: DataTypes.STRING, // e.g., '2 hours', '1 week', '30 minutes'
    allowNull: true,
  },
  priority: {
    type: DataTypes.ENUM('high', 'medium', 'low'),
    defaultValue: 'medium',
  },
  tags: {
    type: DataTypes.JSON, // Array of tags for better matching
    allowNull: true,
  },
  suggestedForKpiId: {
    type: DataTypes.INTEGER,
    allowNull: true,
  },
  suggestedForDepartmentId: {
    type: DataTypes.INTEGER,
    allowNull: true,
  },
  suggestedForRoleId: {
    type: DataTypes.INTEGER,
    allowNull: true,
  },
  suggestedForUserId: {
    type: DataTypes.INTEGER,
    allowNull: true, // Personalized recommendations
  },
  systemRecommended: {
    type: DataTypes.BOOLEAN,
    defaultValue: false,
  },
  aiGenerated: {
    type: DataTypes.BOOLEAN,
    defaultValue: false,
  },
  effectiveness: {
    type: DataTypes.FLOAT, // Track how effective this resource is (0-5)
    allowNull: true,
  },
  usageCount: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
  },
  avgRating: {
    type: DataTypes.FLOAT,
    allowNull: true,
  },
  createdBy: {
    type: DataTypes.INTEGER,
    allowNull: true,
  },
  isActive: {
    type: DataTypes.BOOLEAN,
    defaultValue: true,
  },
  insightId: {
    type: DataTypes.INTEGER,
    allowNull: true,
    references: {
      model: 'AI_Insights',
      key: 'id',
    },
    onDelete: 'CASCADE',
  },
}, {
  sequelize,
  modelName: 'RecommendedResource',
  tableName: 'RecommendedResources',
  timestamps: true,
});

module.exports = RecommendedResource;