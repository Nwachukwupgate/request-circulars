'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up (queryInterface, Sequelize) {
    await Promise.all([
      queryInterface.addColumn('KPI_Assignments', 'dueDate', {
        type: Sequelize.DATE,
        allowNull: true,
      }),
      queryInterface.addColumn('KPI_Assignments', 'status', {
        type: Sequelize.ENUM('pending', 'in_progress', 'completed', 'overdue'),
        allowNull: true,
        defaultValue: 'pending',
      }),
    ]);
  },

  async down (queryInterface, Sequelize) {
    await Promise.all([
      queryInterface.removeColumn('KPI_Assignments', 'dueDate'),
      queryInterface.removeColumn('KPI_Assignments', 'status'),
    ]);
  }
};
