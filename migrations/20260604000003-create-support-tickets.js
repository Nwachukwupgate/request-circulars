'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('SupportTickets', {
      id: {
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
        type: Sequelize.INTEGER,
      },
      companyId: {
        type: Sequelize.INTEGER,
        allowNull: true,
        references: { model: 'Companies', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      },
      userId: {
        type: Sequelize.INTEGER,
        allowNull: true,
        references: { model: 'Users', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      },
      contactEmail: {
        type: Sequelize.STRING,
        allowNull: true,
      },
      contactName: {
        type: Sequelize.STRING,
        allowNull: true,
      },
      subject: {
        type: Sequelize.STRING,
        allowNull: false,
      },
      description: {
        type: Sequelize.TEXT,
        allowNull: true,
      },
      category: {
        type: Sequelize.ENUM('billing', 'technical', 'complaint', 'feature', 'other'),
        allowNull: false,
        defaultValue: 'other',
      },
      priority: {
        type: Sequelize.ENUM('low', 'medium', 'high', 'urgent'),
        allowNull: false,
        defaultValue: 'medium',
      },
      status: {
        type: Sequelize.ENUM('open', 'in_progress', 'waiting', 'resolved', 'closed'),
        allowNull: false,
        defaultValue: 'open',
      },
      assignedTo: {
        type: Sequelize.STRING,
        allowNull: true,
      },
      metadata: {
        type: Sequelize.JSONB,
        allowNull: true,
      },
      createdAt: {
        allowNull: false,
        type: Sequelize.DATE,
      },
      updatedAt: {
        allowNull: false,
        type: Sequelize.DATE,
      },
    });

    await queryInterface.createTable('SupportMessages', {
      id: {
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
        type: Sequelize.INTEGER,
      },
      ticketId: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: 'SupportTickets', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      authorType: {
        type: Sequelize.ENUM('support', 'customer'),
        allowNull: false,
        defaultValue: 'support',
      },
      authorName: {
        type: Sequelize.STRING,
        allowNull: true,
      },
      message: {
        type: Sequelize.TEXT,
        allowNull: false,
      },
      isInternal: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },
      createdAt: {
        allowNull: false,
        type: Sequelize.DATE,
      },
      updatedAt: {
        allowNull: false,
        type: Sequelize.DATE,
      },
    });

    await queryInterface.addIndex('SupportTickets', ['companyId']);
    await queryInterface.addIndex('SupportTickets', ['status']);
    await queryInterface.addIndex('SupportTickets', ['priority']);
    await queryInterface.addIndex('SupportMessages', ['ticketId']);
  },

  async down(queryInterface) {
    await queryInterface.dropTable('SupportMessages');
    await queryInterface.dropTable('SupportTickets');
    await queryInterface.sequelize.query('DROP TYPE IF EXISTS "enum_SupportTickets_category";');
    await queryInterface.sequelize.query('DROP TYPE IF EXISTS "enum_SupportTickets_priority";');
    await queryInterface.sequelize.query('DROP TYPE IF EXISTS "enum_SupportTickets_status";');
    await queryInterface.sequelize.query('DROP TYPE IF EXISTS "enum_SupportMessages_authorType";');
  },
};
