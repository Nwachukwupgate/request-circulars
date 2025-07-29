'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up (queryInterface, Sequelize) {
    await queryInterface.addColumn('KPI_Assignments', 'priorityLevel', {
      type: Sequelize.ENUM('high', 'medium', 'low'),
      allowNull: true,
      defaultValue: 'medium',
    });

    await queryInterface.addColumn('KPI_Assignments', 'description', {
      type: Sequelize.TEXT,
      allowNull: true,
    });
  },

  async down (queryInterface, Sequelize) {
    await queryInterface.removeColumn('KPI_Assignments', 'priorityLevel');
    await queryInterface.removeColumn('KPI_Assignments', 'description');

    // Drop ENUM type to prevent type clutter (Postgres-specific cleanup)
    await queryInterface.sequelize.query('DROP TYPE IF EXISTS "enum_KPI_Assignments_priorityLevel";');
  }
};
