'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up (queryInterface, Sequelize) {
    await Promise.all([
      queryInterface.addColumn('RecommendedResources', 'category', {
        type: Sequelize.STRING,
        allowNull: true,
      }),
      queryInterface.addColumn('RecommendedResources', 'difficulty', {
        type: Sequelize.ENUM('beginner', 'intermediate', 'advanced'),
        allowNull: true,
      }),
      queryInterface.addColumn('RecommendedResources', 'estimatedDuration', {
        type: Sequelize.STRING,
        allowNull: true,
      }),
      queryInterface.addColumn('RecommendedResources', 'priority', {
        type: Sequelize.ENUM('high', 'medium', 'low'),
        defaultValue: 'medium',
      }),
      queryInterface.addColumn('RecommendedResources', 'tags', {
        type: Sequelize.JSON,
        allowNull: true,
      }),
      queryInterface.addColumn('RecommendedResources', 'suggestedForUserId', {
        type: Sequelize.INTEGER,
        allowNull: true,
      }),
      queryInterface.addColumn('RecommendedResources', 'aiGenerated', {
        type: Sequelize.BOOLEAN,
        defaultValue: false,
      }),
      queryInterface.addColumn('RecommendedResources', 'effectiveness', {
        type: Sequelize.FLOAT,
        allowNull: true,
      }),
      queryInterface.addColumn('RecommendedResources', 'usageCount', {
        type: Sequelize.INTEGER,
        defaultValue: 0,
      }),
      queryInterface.addColumn('RecommendedResources', 'avgRating', {
        type: Sequelize.FLOAT,
        allowNull: true,
      }),
      queryInterface.addColumn('RecommendedResources', 'isActive', {
        type: Sequelize.BOOLEAN,
        defaultValue: true,
      }),
      queryInterface.changeColumn('RecommendedResources', 'type', {
        type: Sequelize.ENUM('course', 'article', 'book', 'video', 'tool', 'podcast', 'tutorial', 'webinar', 'other'),
        allowNull: false,
      }),
    ]);
  },

  async down (queryInterface, Sequelize) {
    await Promise.all([
      queryInterface.removeColumn('RecommendedResources', 'category'),
      queryInterface.removeColumn('RecommendedResources', 'difficulty'),
      queryInterface.removeColumn('RecommendedResources', 'estimatedDuration'),
      queryInterface.removeColumn('RecommendedResources', 'priority'),
      queryInterface.removeColumn('RecommendedResources', 'tags'),
      queryInterface.removeColumn('RecommendedResources', 'suggestedForUserId'),
      queryInterface.removeColumn('RecommendedResources', 'aiGenerated'),
      queryInterface.removeColumn('RecommendedResources', 'effectiveness'),
      queryInterface.removeColumn('RecommendedResources', 'usageCount'),
      queryInterface.removeColumn('RecommendedResources', 'avgRating'),
      queryInterface.removeColumn('RecommendedResources', 'isActive'),
      queryInterface.changeColumn('RecommendedResources', 'type', {
        type: Sequelize.ENUM('course', 'article', 'book', 'video', 'tool', 'other'),
        allowNull: false,
      }),
    ]);
  }
};
