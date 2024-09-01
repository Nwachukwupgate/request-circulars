'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up (queryInterface, Sequelize) {
    await queryInterface.addColumn('Requests', 'cfoApprovalStatus', {
      type: Sequelize.ENUM('pending', 'approved', 'rejected'),
      allowNull: true,
      defaultValue: 'pending',
    });
  },

  async down (queryInterface, Sequelize) {
    await queryInterface.removeColumn('Requests', 'cfoApprovalStatus');
  }
};
