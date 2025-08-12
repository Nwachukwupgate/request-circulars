'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up (queryInterface, Sequelize) {
    await queryInterface.addColumn('KPI_Reports', 'kpiAssignmentId', {
      type: Sequelize.INTEGER,
      allowNull: false,
      references: {
        model: 'KPI_Assignments',
        key: 'id',
      },
      onUpdate: 'CASCADE',
      onDelete: 'CASCADE', // Optional: Remove reports if the assignment is deleted
    });
  },

  async down (queryInterface, Sequelize) {
    await queryInterface.removeColumn('KPI_Reports', 'kpiAssignmentId');
  }
};
