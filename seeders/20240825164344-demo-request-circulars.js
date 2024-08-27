'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.bulkInsert('Circulars', [
      {
        title: 'Company-wide Meeting',
        description: 'A mandatory meeting for all staff to discuss the upcoming changes to the company policies.',
        targetType: 'all',
        targetId: null, // 'all' does not need a specific targetId
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        title: 'Department Budget Review',
        description: 'The Finance Department is requested to submit the budget review for the current quarter.',
        targetType: 'department',
        targetId: 1, // Assuming 1 corresponds to the Finance Department
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        title: 'Special Project Assignment',
        description: 'This is a special project assignment for specific members. Please check your email for details.',
        targetType: 'specific',
        targetId: 2, // Assuming 2 corresponds to a specific user or a group of users
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        title: 'New Health and Safety Regulations',
        description: 'All staff are required to familiarize themselves with the new health and safety regulations.',
        targetType: 'all',
        targetId: null, // 'all' does not need a specific targetId
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        title: 'Team Building Event',
        description: 'The HR Department is organizing a team building event. All department members are invited.',
        targetType: 'department',
        targetId: 3, // Assuming 3 corresponds to the HR Department
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ], {});
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.bulkDelete('Circulars', null, {});
  }
};
