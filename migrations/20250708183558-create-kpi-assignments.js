'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up (queryInterface, Sequelize) {
    await queryInterface.createTable('KPI_Assignments', {
      id: {
        type: Sequelize.INTEGER,
        autoIncrement: true,
        primaryKey: true,
      },
      staffId: {
        type: Sequelize.INTEGER,
        allowNull: false,
      },
      kpiTemplateId: {
        type: Sequelize.INTEGER,
        allowNull: false,
      },
      targetValue: {
        type: Sequelize.FLOAT,
        allowNull: false,
      },
      assignedAt: {
        type: Sequelize.DATE,
        defaultValue: Sequelize.NOW,
      },
      createdAt: Sequelize.DATE,
      updatedAt: Sequelize.DATE,
    });
  },

  async down (queryInterface, Sequelize) {
    await queryInterface.dropTable('KPI_Assignments');
  }
};
