'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.bulkInsert('Roles', [
      {
        name: 'ICT',
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        name: 'HOD Of Sales',
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        name: 'MD',
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        name: 'COO',
        createdAt: new Date(),
        updatedAt: new Date(),
      }
    ], {});
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.bulkDelete('Roles', null, {});
  }
};
