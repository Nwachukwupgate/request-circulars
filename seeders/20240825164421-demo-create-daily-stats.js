'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.bulkInsert('DailyStats', [
      {
        date: '2024-08-20',
        totalEmployees: 50,
        totalRejectedRequests: 3,
        totalApprovedRequests: 10,
        totalCirculars: 2,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        date: '2024-08-21',
        totalEmployees: 52,
        totalRejectedRequests: 1,
        totalApprovedRequests: 15,
        totalCirculars: 3,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        date: '2024-08-22',
        totalEmployees: 53,
        totalRejectedRequests: 2,
        totalApprovedRequests: 12,
        totalCirculars: 4,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        date: '2024-08-23',
        totalEmployees: 54,
        totalRejectedRequests: 4,
        totalApprovedRequests: 14,
        totalCirculars: 5,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        date: '2024-08-24',
        totalEmployees: 55,
        totalRejectedRequests: 0,
        totalApprovedRequests: 20,
        totalCirculars: 6,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ], {});
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.bulkDelete('DailyStats', null, {});
  }
};
