'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up (queryInterface, Sequelize) {
    await queryInterface.addColumn('RequestApprovers', 'userId', {
      type: Sequelize.INTEGER, // or Sequelize.UUID
      allowNull: false,
      references: {
        model: 'Users',
        key: 'id',
      },
    });
  },

  async down (queryInterface, Sequelize) {
    await queryInterface.removeColumn('RequestApprovers', 'userId');
  }
};
