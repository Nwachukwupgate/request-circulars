'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    // Change column name from `imageUrl` to `file`
    await queryInterface.renameColumn('Requests', 'file', 'imageUrl');

    // Optionally set the new column to a different data type or apply constraints
    await queryInterface.changeColumn('Requests', 'imageUrl', {
      type: Sequelize.STRING,
      allowNull: true,
    });
  },

  async down(queryInterface, Sequelize) {
    // Rollback changes if needed
    await queryInterface.renameColumn('Requests', 'imageUrl', 'file');
  }
};