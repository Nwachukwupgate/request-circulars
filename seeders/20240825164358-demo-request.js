'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.bulkInsert('Requests', [
      {
        userId: 1, // Assuming 'John Doe' has ID 1
        departmentId: 2, // Assuming 'Engineering' has ID 2
        itemName: 'New Laptop',
        itemDescription: 'Requesting a new laptop for development work',
        amount: 1500,
        dateNeeded: new Date(),
        imageUrl: "https://i.pcmag.com/imagery/roundups/07ml3nh3QrzTLZ9UycfQQB2-52..v1696534815.jpg",
        status: 'pending',
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        userId: 2, // Assuming 'Jane Smith' has ID 2
        departmentId: 1, // Assuming 'Human Resources' has ID 1
        itemName: 'Office Chair',
        itemDescription: 'Requesting a new office chair for comfort',
        amount: 300,
        dateNeeded: new Date(),
        imageUrl: "",
        status: 'pending',
        createdAt: new Date(),
        updatedAt: new Date(),
      }
    ], {});
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.bulkDelete('Requests', null, {});
  }
};
