'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up (queryInterface, Sequelize) {
   await queryInterface.changeColumn('KPI_Reports', 'period', {
      type: Sequelize.ENUM('daily', 'weekly', 'monthly', 'quarterly'),
      allowNull: false,
    });
  },

  async down (queryInterface, Sequelize) {
    await queryInterface.changeColumn('KPI_Reports', 'period', {
      type: Sequelize.ENUM('weekly', 'monthly', 'quarterly'),
      allowNull: false,
    });
  }
};
