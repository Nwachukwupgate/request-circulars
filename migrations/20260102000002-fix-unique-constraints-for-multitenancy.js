'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    // Remove the old unique constraint on Departments.name
    try {
      await queryInterface.removeConstraint('Departments', 'Departments_name_key');
    } catch (e) {
      console.log('Departments_name_key constraint may not exist, continuing...');
    }

    // Add composite unique constraint on (companyId, name) for Departments
    await queryInterface.addConstraint('Departments', {
      fields: ['companyId', 'name'],
      type: 'unique',
      name: 'Departments_companyId_name_unique'
    });

    // Remove the old unique constraint on Roles.name if it exists
    try {
      await queryInterface.removeConstraint('Roles', 'Roles_name_key');
    } catch (e) {
      console.log('Roles_name_key constraint may not exist, continuing...');
    }

    // Add composite unique constraint on (companyId, name) for Roles
    await queryInterface.addConstraint('Roles', {
      fields: ['companyId', 'name'],
      type: 'unique',
      name: 'Roles_companyId_name_unique'
    });
  },

  async down(queryInterface, Sequelize) {
    // Remove composite constraints
    try {
      await queryInterface.removeConstraint('Departments', 'Departments_companyId_name_unique');
    } catch (e) {
      console.log('Could not remove Departments_companyId_name_unique');
    }

    try {
      await queryInterface.removeConstraint('Roles', 'Roles_companyId_name_unique');
    } catch (e) {
      console.log('Could not remove Roles_companyId_name_unique');
    }

    // Restore original unique constraints
    await queryInterface.addConstraint('Departments', {
      fields: ['name'],
      type: 'unique',
      name: 'Departments_name_key'
    });

    await queryInterface.addConstraint('Roles', {
      fields: ['name'],
      type: 'unique',
      name: 'Roles_name_key'
    });
  }
};

