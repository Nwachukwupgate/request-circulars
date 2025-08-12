'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up (queryInterface, Sequelize) {
    await queryInterface.createTable('AI_Insights', {
      id: {
        type: Sequelize.INTEGER,
        autoIncrement: true,
        primaryKey: true,
        allowNull: false,
      },
      kpiAssignmentId: {
        type: Sequelize.INTEGER,
        allowNull: false,
      },
      staffId: {
        type: Sequelize.INTEGER,
        allowNull: false,
      },
      insightType: {
        type: Sequelize.ENUM(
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
        type: Sequelize.JSON,
        allowNull: true,
      },
      analysisResult: {
        type: Sequelize.TEXT,
        allowNull: true,
      },
      recommendations: {
        type: Sequelize.JSON,
        allowNull: true,
      },
      confidenceScore: {
        type: Sequelize.FLOAT,
        allowNull: true,
      },
      riskLevel: {
        type: Sequelize.ENUM('low', 'medium', 'high', 'critical'),
        allowNull: true,
      },
      actionItems: {
        type: Sequelize.JSON,
        allowNull: true,
      },
      generatedAt: {
        type: Sequelize.DATE,
        defaultValue: Sequelize.fn('NOW'),
      },
      isActive: {
        type: Sequelize.BOOLEAN,
        defaultValue: true,
      },
      createdAt: {
        allowNull: false,
        type: Sequelize.DATE,
        defaultValue: Sequelize.fn('NOW'),
      },
      updatedAt: {
        allowNull: false,
        type: Sequelize.DATE,
        defaultValue: Sequelize.fn('NOW'),
      },
    });
  },

  async down (queryInterface, Sequelize) {
    await queryInterface.dropTable('AI_Insights');
  }
};
