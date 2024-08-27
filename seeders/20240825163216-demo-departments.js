'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.bulkInsert('Departments', [
      {
        name: 'ICT',
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        name: 'Executive',
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        name: 'Account',
        createdAt: new Date(),
        updatedAt: new Date(),
      }
    ], {});
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.bulkDelete('Roles', null, {});
  }
};
