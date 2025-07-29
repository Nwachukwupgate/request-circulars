'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up (queryInterface, Sequelize) {
    await queryInterface.createTable('KPI_Feedback', {
      id: {
        type: Sequelize.INTEGER,
        autoIncrement: true,
        primaryKey: true,
      },
      reportId: {
        type: Sequelize.INTEGER,
        allowNull: false,
      },
      systemFeedback: Sequelize.TEXT,
      managerComment: Sequelize.TEXT,
      recommendation: Sequelize.TEXT,
      createdAt: Sequelize.DATE,
      updatedAt: Sequelize.DATE,
    });
  },

  async down (queryInterface, Sequelize) {
    await queryInterface.dropTable('KPI_Feedback');
  }
};
