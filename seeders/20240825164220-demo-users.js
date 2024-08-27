'use strict';

const bcrypt = require('bcrypt');

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    // Use bcrypt to hash passwords
    const hashedPassword1 = await bcrypt.hash('password123', 10);
    const hashedPassword2 = await bcrypt.hash('password456', 10);
    const hashedPassword3 = await bcrypt.hash('password789', 10);

    await queryInterface.bulkInsert('Users', [
      {
        firstName: 'John',
        surname: 'Doe',
        email: 'john.doe@example.com',
        password: hashedPassword1, // Replace with hashed password
        departmentId: 1, // Assume this department exists
        roleId: 1,       // Assume this role exists
        employeeType: 'staff',
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        firstName: 'Jane',
        surname: 'Smith',
        email: 'jane.smith@example.com',
        password: hashedPassword2, // Replace with hashed password
        departmentId: 2, // Assume this department exists
        roleId: 2,       // Assume this role exists
        employeeType: 'contract',
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        firstName: 'Emily',
        surname: 'Johnson',
        email: 'emily.johnson@example.com',
        password: hashedPassword3, // Replace with hashed password
        departmentId: 3, // Assume this department exists
        roleId: 3,       // Assume this role exists
        employeeType: 'staff',
        createdAt: new Date(),
        updatedAt: new Date(),
      }
    ], {});
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.bulkDelete('Users', null, {});
  }
};
