'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.addColumn('Requests', 'hodApprovalStatus', {
      type: Sequelize.ENUM('pending', 'approved', 'rejected'),
      defaultValue: 'pending',
      allowNull: false,
    });
    await queryInterface.addColumn('Requests', 'cooApprovalStatus', {
      type: Sequelize.ENUM('pending', 'approved', 'rejected'),
      defaultValue: 'pending',
      allowNull: false,
    });
    await queryInterface.addColumn('Requests', 'mdApprovalStatus', {
      type: Sequelize.ENUM('pending', 'approved', 'rejected'),
      defaultValue: 'pending',
      allowNull: false,
    });
    await queryInterface.addColumn('Requests', 'accountStatus', {
      type: Sequelize.ENUM('pending', 'paid'),
      defaultValue: 'pending',
      allowNull: false,
    });
    await queryInterface.addColumn('Requests', 'finalStatus', {
      type: Sequelize.ENUM('pending', 'approved', 'rejected'),
      defaultValue: 'pending',
      allowNull: false,
    });
  },
  down: async (queryInterface, Sequelize) => {
    await queryInterface.removeColumn('Requests', 'hodApprovalStatus');
    await queryInterface.removeColumn('Requests', 'cooApprovalStatus');
    await queryInterface.removeColumn('Requests', 'mdApprovalStatus');
    await queryInterface.removeColumn('Requests', 'accountStatus');
    await queryInterface.removeColumn('Requests', 'finalStatus');
  },
};