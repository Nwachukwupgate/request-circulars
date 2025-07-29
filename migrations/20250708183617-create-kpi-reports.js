'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up (queryInterface, Sequelize) {
    await queryInterface.createTable('KPI_Reports', {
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
      actualValue: {
        type: Sequelize.FLOAT,
        allowNull: false,
      },
      period: {
        type: Sequelize.ENUM('weekly', 'monthly', 'quarterly'),
        allowNull: false,
      },
      reportDate: {
        type: Sequelize.DATE,
        defaultValue: Sequelize.NOW,
      },
      notes: Sequelize.TEXT,
      createdAt: Sequelize.DATE,
      updatedAt: Sequelize.DATE,
    });
  },

  async down (queryInterface, Sequelize) {
    await queryInterface.dropTable('KPI_Reports');
  }
};
