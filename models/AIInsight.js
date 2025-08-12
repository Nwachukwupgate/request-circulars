const { Model, DataTypes } = require('sequelize');
const sequelize = require('../config/sequelizeConfig');

class AIInsight extends Model {}

AIInsight.init({
  kpiAssignmentId: {
    type: DataTypes.INTEGER,
    allowNull: false,
  },
  staffId: {
    type: DataTypes.INTEGER,
    allowNull: false,
  },
  insightType: {
    type: DataTypes.ENUM(
      'progress_prediction', 
      'performance_analysis', 
      'resource_recommendation', 
      'risk_assessment',
      'improvement_suggestion',
      'deadline_forecast'
    ),
    allowNull: false,
  },
  predictionData: {
    type: DataTypes.JSON, // Store predictions like completion probability, estimated completion date
    allowNull: true,
  },
  analysisResult: {
    type: DataTypes.TEXT,
    allowNull: true,
  },
  recommendations: {
    type: DataTypes.JSON, // Array of recommended actions/resources
    allowNull: true,
  },
  confidenceScore: {
    type: DataTypes.FLOAT, // 0-1 score indicating AI confidence
    allowNull: true,
  },
  riskLevel: {
    type: DataTypes.ENUM('low', 'medium', 'high', 'critical'),
    allowNull: true,
  },
  actionItems: {
    type: DataTypes.JSON, // Specific actions user should take
    allowNull: true,
  },
  generatedAt: {
    type: DataTypes.DATE,
    defaultValue: DataTypes.NOW,
  },
  isActive: {
    type: DataTypes.BOOLEAN,
    defaultValue: true,
  }
}, {
  sequelize,
  modelName: 'AIInsight',
  tableName: 'AI_Insights',
  timestamps: true,
});

module.exports = AIInsight;