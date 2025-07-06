'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    // First drop the dependent table
    await queryInterface.dropTable('RequestApprovers');

    // Then drop the main Requests table
    await queryInterface.dropTable('Requests');

    // Recreate it with the updated structure
    await queryInterface.createTable('Requests', {
      id: {
        type: Sequelize.INTEGER,
        autoIncrement: true,
        primaryKey: true
      },

      requestType: {
        type: Sequelize.ENUM('financial', 'it_support', 'leave_hr', 'procurement', 'general_admin'),
        allowNull: false,
      },

      title: Sequelize.STRING,
      description: Sequelize.TEXT,
      dateNeeded: Sequelize.DATE,
      attachment: Sequelize.STRING,

      // Financial
      amount: Sequelize.FLOAT,
      vendor: Sequelize.STRING,
      paymentMethod: Sequelize.STRING,
      supportingDocuments: Sequelize.STRING,

      // IT Support
      issueTitle: Sequelize.STRING,
      urgencyLevel: Sequelize.ENUM('low', 'medium', 'high'),
      deviceName: Sequelize.STRING,
      location: Sequelize.STRING,
      requestedItem: Sequelize.STRING,

      // Leave / HR
      employeeName: Sequelize.STRING,
      leaveType: Sequelize.STRING,
      startDate: Sequelize.DATE,
      endDate: Sequelize.DATE,
      reason: Sequelize.TEXT,
      supervisorName: Sequelize.STRING,

      // Procurement
      itemName: Sequelize.STRING,
      quantity: Sequelize.INTEGER,
      preferredVendor: Sequelize.STRING,
      expectedDeliveryDate: Sequelize.DATE,
      justification: Sequelize.TEXT,

      // General Admin
      requestTitle: Sequelize.STRING,
      department: Sequelize.STRING,

      finalStatus: {
        type: Sequelize.ENUM('pending', 'approved', 'rejected'),
        defaultValue: 'pending',
        allowNull: false,
      },

      comment: Sequelize.STRING,

      userId: {
        type: Sequelize.INTEGER,
        allowNull: false,
      },
      departmentId: {
        type: Sequelize.INTEGER,
        allowNull: false,
      },
      roleId: {
        type: Sequelize.INTEGER,
        allowNull: false,
      },

      createdAt: Sequelize.DATE,
      updatedAt: Sequelize.DATE,
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable('RequestApprovers');
    await queryInterface.dropTable('Requests');
  }
};
