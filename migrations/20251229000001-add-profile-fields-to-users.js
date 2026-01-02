'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('Users', 'profileImage', {
      type: Sequelize.STRING,
      allowNull: true,
    });

    await queryInterface.addColumn('Users', 'phone', {
      type: Sequelize.STRING,
      allowNull: true,
    });

    await queryInterface.addColumn('Users', 'bio', {
      type: Sequelize.TEXT,
      allowNull: true,
    });

    await queryInterface.addColumn('Users', 'location', {
      type: Sequelize.STRING,
      allowNull: true,
    });

    await queryInterface.addColumn('Users', 'jobTitle', {
      type: Sequelize.STRING,
      allowNull: true,
    });

    await queryInterface.addColumn('Users', 'settings', {
      type: Sequelize.JSONB,
      allowNull: true,
      defaultValue: {
        emailOnCircular: true,
        emailOnRequest: true,
        emailOnKpiAssigned: true,
        emailOnKpiReminder: true,
        emailOnFeedback: true,
        pushNotifications: true,
        weeklyDigest: false,
        darkMode: false
      }
    });

    await queryInterface.addColumn('Users', 'lastActiveAt', {
      type: Sequelize.DATE,
      allowNull: true,
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.removeColumn('Users', 'profileImage');
    await queryInterface.removeColumn('Users', 'phone');
    await queryInterface.removeColumn('Users', 'bio');
    await queryInterface.removeColumn('Users', 'location');
    await queryInterface.removeColumn('Users', 'jobTitle');
    await queryInterface.removeColumn('Users', 'settings');
    await queryInterface.removeColumn('Users', 'lastActiveAt');
  },
};

