'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up (queryInterface, Sequelize) {
    await queryInterface.addColumn('RecommendedResources', 'insightId', {
      type: Sequelize.INTEGER,
      references: {
        model: 'AI_Insights',
        key: 'id',
      },
      onDelete: 'CASCADE',
      allowNull: true,
    });
  },

  async down (queryInterface, Sequelize) {
    await queryInterface.removeColumn('RecommendedResources', 'insightId');
  }
};
