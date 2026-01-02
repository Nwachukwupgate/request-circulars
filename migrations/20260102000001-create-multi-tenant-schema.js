'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    // Create Companies table
    await queryInterface.createTable('Companies', {
      id: {
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
        type: Sequelize.INTEGER
      },
      name: {
        type: Sequelize.STRING,
        allowNull: false
      },
      slug: {
        type: Sequelize.STRING,
        allowNull: false,
        unique: true
      },
      email: {
        type: Sequelize.STRING,
        allowNull: false
      },
      phone: {
        type: Sequelize.STRING,
        allowNull: true
      },
      address: {
        type: Sequelize.TEXT,
        allowNull: true
      },
      logo: {
        type: Sequelize.STRING,
        allowNull: true
      },
      website: {
        type: Sequelize.STRING,
        allowNull: true
      },
      industry: {
        type: Sequelize.STRING,
        allowNull: true
      },
      size: {
        type: Sequelize.ENUM('1-10', '11-50', '51-200', '201-500', '500+'),
        allowNull: true
      },
      country: {
        type: Sequelize.STRING(2),
        allowNull: true
      },
      timezone: {
        type: Sequelize.STRING,
        allowNull: true,
        defaultValue: 'UTC'
      },
      currency: {
        type: Sequelize.STRING(3),
        allowNull: false,
        defaultValue: 'USD'
      },
      subscriptionPlan: {
        type: Sequelize.ENUM('starter', 'professional', 'enterprise'),
        allowNull: false,
        defaultValue: 'starter'
      },
      subscriptionStatus: {
        type: Sequelize.ENUM('trialing', 'active', 'past_due', 'cancelled', 'expired'),
        allowNull: false,
        defaultValue: 'trialing'
      },
      trialStartDate: {
        type: Sequelize.DATE,
        allowNull: true
      },
      trialEndDate: {
        type: Sequelize.DATE,
        allowNull: true
      },
      subscriptionStartDate: {
        type: Sequelize.DATE,
        allowNull: true
      },
      subscriptionEndDate: {
        type: Sequelize.DATE,
        allowNull: true
      },
      billingCycle: {
        type: Sequelize.ENUM('monthly', 'yearly'),
        allowNull: false,
        defaultValue: 'monthly'
      },
      maxUsers: {
        type: Sequelize.INTEGER,
        allowNull: false,
        defaultValue: 15
      },
      maxDepartments: {
        type: Sequelize.INTEGER,
        allowNull: false,
        defaultValue: 3
      },
      features: {
        type: Sequelize.JSONB,
        allowNull: true,
        defaultValue: {
          kpiManagement: false,
          apiAccess: false,
          advancedAnalytics: false,
          customWorkflows: false,
          auditLogs: false,
          sso: false,
          aiInsights: false
        }
      },
      settings: {
        type: Sequelize.JSONB,
        allowNull: true,
        defaultValue: {
          allowUserRegistration: false,
          requireEmailVerification: true,
          defaultDepartmentId: null,
          defaultRoleId: null
        }
      },
      isActive: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: true
      },
      stripeCustomerId: {
        type: Sequelize.STRING,
        allowNull: true
      },
      paystackCustomerId: {
        type: Sequelize.STRING,
        allowNull: true
      },
      createdAt: {
        allowNull: false,
        type: Sequelize.DATE
      },
      updatedAt: {
        allowNull: false,
        type: Sequelize.DATE
      }
    });

    // Create Subscriptions table
    await queryInterface.createTable('Subscriptions', {
      id: {
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
        type: Sequelize.INTEGER
      },
      companyId: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: {
          model: 'Companies',
          key: 'id'
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE'
      },
      plan: {
        type: Sequelize.ENUM('starter', 'professional', 'enterprise'),
        allowNull: false
      },
      billingCycle: {
        type: Sequelize.ENUM('monthly', 'yearly'),
        allowNull: false
      },
      status: {
        type: Sequelize.ENUM('active', 'cancelled', 'past_due', 'expired'),
        allowNull: false,
        defaultValue: 'active'
      },
      currency: {
        type: Sequelize.STRING(3),
        allowNull: false
      },
      amount: {
        type: Sequelize.DECIMAL(12, 2),
        allowNull: false
      },
      currentPeriodStart: {
        type: Sequelize.DATE,
        allowNull: false
      },
      currentPeriodEnd: {
        type: Sequelize.DATE,
        allowNull: false
      },
      cancelledAt: {
        type: Sequelize.DATE,
        allowNull: true
      },
      cancelReason: {
        type: Sequelize.TEXT,
        allowNull: true
      },
      stripeSubscriptionId: {
        type: Sequelize.STRING,
        allowNull: true
      },
      paystackSubscriptionCode: {
        type: Sequelize.STRING,
        allowNull: true
      },
      metadata: {
        type: Sequelize.JSONB,
        allowNull: true
      },
      createdAt: {
        allowNull: false,
        type: Sequelize.DATE
      },
      updatedAt: {
        allowNull: false,
        type: Sequelize.DATE
      }
    });

    // Create Payments table
    await queryInterface.createTable('Payments', {
      id: {
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
        type: Sequelize.INTEGER
      },
      companyId: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: {
          model: 'Companies',
          key: 'id'
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE'
      },
      subscriptionId: {
        type: Sequelize.INTEGER,
        allowNull: true,
        references: {
          model: 'Subscriptions',
          key: 'id'
        },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL'
      },
      amount: {
        type: Sequelize.DECIMAL(12, 2),
        allowNull: false
      },
      currency: {
        type: Sequelize.STRING(3),
        allowNull: false
      },
      status: {
        type: Sequelize.ENUM('pending', 'successful', 'failed', 'refunded'),
        allowNull: false,
        defaultValue: 'pending'
      },
      paymentMethod: {
        type: Sequelize.ENUM('card', 'bank_transfer', 'paystack', 'stripe'),
        allowNull: true
      },
      stripePaymentIntentId: {
        type: Sequelize.STRING,
        allowNull: true
      },
      paystackReference: {
        type: Sequelize.STRING,
        allowNull: true
      },
      invoiceNumber: {
        type: Sequelize.STRING,
        allowNull: true,
        unique: true
      },
      invoiceUrl: {
        type: Sequelize.STRING,
        allowNull: true
      },
      description: {
        type: Sequelize.STRING,
        allowNull: true
      },
      periodStart: {
        type: Sequelize.DATE,
        allowNull: true
      },
      periodEnd: {
        type: Sequelize.DATE,
        allowNull: true
      },
      paidAt: {
        type: Sequelize.DATE,
        allowNull: true
      },
      metadata: {
        type: Sequelize.JSONB,
        allowNull: true
      },
      createdAt: {
        allowNull: false,
        type: Sequelize.DATE
      },
      updatedAt: {
        allowNull: false,
        type: Sequelize.DATE
      }
    });

    // Add companyId to Users table
    await queryInterface.addColumn('Users', 'companyId', {
      type: Sequelize.INTEGER,
      allowNull: true,
      references: {
        model: 'Companies',
        key: 'id'
      },
      onUpdate: 'CASCADE',
      onDelete: 'CASCADE'
    });

    // Add isCompanyAdmin to Users table
    await queryInterface.addColumn('Users', 'isCompanyAdmin', {
      type: Sequelize.BOOLEAN,
      allowNull: false,
      defaultValue: false
    });

    // Add companyId to Departments table
    await queryInterface.addColumn('Departments', 'companyId', {
      type: Sequelize.INTEGER,
      allowNull: true,
      references: {
        model: 'Companies',
        key: 'id'
      },
      onUpdate: 'CASCADE',
      onDelete: 'CASCADE'
    });

    // Add companyId to Roles table
    await queryInterface.addColumn('Roles', 'companyId', {
      type: Sequelize.INTEGER,
      allowNull: true,
      references: {
        model: 'Companies',
        key: 'id'
      },
      onUpdate: 'CASCADE',
      onDelete: 'CASCADE'
    });

    // Add permissions to Roles table
    await queryInterface.addColumn('Roles', 'permissions', {
      type: Sequelize.JSONB,
      allowNull: true,
      defaultValue: {}
    });

    // Add indexes for better query performance
    await queryInterface.addIndex('Companies', ['slug']);
    await queryInterface.addIndex('Companies', ['subscriptionStatus']);
    await queryInterface.addIndex('Users', ['companyId']);
    await queryInterface.addIndex('Departments', ['companyId']);
    await queryInterface.addIndex('Roles', ['companyId']);
    await queryInterface.addIndex('Subscriptions', ['companyId']);
    await queryInterface.addIndex('Payments', ['companyId']);
  },

  async down(queryInterface, Sequelize) {
    // Remove indexes
    await queryInterface.removeIndex('Payments', ['companyId']);
    await queryInterface.removeIndex('Subscriptions', ['companyId']);
    await queryInterface.removeIndex('Roles', ['companyId']);
    await queryInterface.removeIndex('Departments', ['companyId']);
    await queryInterface.removeIndex('Users', ['companyId']);
    await queryInterface.removeIndex('Companies', ['subscriptionStatus']);
    await queryInterface.removeIndex('Companies', ['slug']);

    // Remove columns from existing tables
    await queryInterface.removeColumn('Roles', 'permissions');
    await queryInterface.removeColumn('Roles', 'companyId');
    await queryInterface.removeColumn('Departments', 'companyId');
    await queryInterface.removeColumn('Users', 'isCompanyAdmin');
    await queryInterface.removeColumn('Users', 'companyId');

    // Drop new tables
    await queryInterface.dropTable('Payments');
    await queryInterface.dropTable('Subscriptions');
    await queryInterface.dropTable('Companies');
  }
};

