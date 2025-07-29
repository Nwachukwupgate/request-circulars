'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up (queryInterface, Sequelize) {
    await queryInterface.createTable('RecommendedResources', {
      id: {
        type: Sequelize.INTEGER,
        autoIncrement: true,
        primaryKey: true,
      },
      title: {
        type: Sequelize.STRING,
        allowNull: false,
      },
      description: Sequelize.TEXT,
      url: {
        type: Sequelize.STRING,
        allowNull: false,
      },
      type: {
        type: Sequelize.ENUM('course', 'article', 'book', 'video', 'tool', 'other'),
        allowNull: false,
      },
      suggestedForKpiId: {
        type: Sequelize.INTEGER,
        allowNull: true,
      },
      suggestedForDepartmentId: {
        type: Sequelize.INTEGER,
        allowNull: true,
      },
      suggestedForRoleId: {
        type: Sequelize.INTEGER,
        allowNull: true,
      },
      systemRecommended: {
        type: Sequelize.BOOLEAN,
        defaultValue: false,
      },
      createdBy: {
        type: Sequelize.INTEGER,
        allowNull: true,
      },
      createdAt: Sequelize.DATE,
      updatedAt: Sequelize.DATE,
    });
  },

  async down (queryInterface, Sequelize) {
    await queryInterface.dropTable('RecommendedResources');
  }
};
