'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    // Create the testing company
    const [company] = await queryInterface.bulkInsert('Companies', [{
      name: 'Testing Company',
      slug: 'testing-company',
      email: 'admin@testingcompany.com',
      phone: '+234 800 000 0000',
      country: 'NG',
      industry: 'Technology',
      size: '11-50',
      currency: 'NGN',
      subscriptionPlan: 'professional',
      subscriptionStatus: 'active',
      trialStartDate: new Date(),
      trialEndDate: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000), // 14 days from now
      subscriptionStartDate: new Date(),
      subscriptionEndDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 days from now
      billingCycle: 'monthly',
      maxUsers: 50,
      maxDepartments: 999999,
      features: JSON.stringify({
        kpiManagement: true,
        apiAccess: false,
        advancedAnalytics: true,
        customWorkflows: true,
        auditLogs: true,
        sso: false,
        aiInsights: false
      }),
      settings: JSON.stringify({
        allowUserRegistration: false,
        requireEmailVerification: true,
        defaultDepartmentId: null,
        defaultRoleId: null
      }),
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date()
    }], { returning: true });

    // Get the company ID (for PostgreSQL with returning, or query for it)
    const companies = await queryInterface.sequelize.query(
      `SELECT id FROM "Companies" WHERE slug = 'testing-company'`,
      { type: Sequelize.QueryTypes.SELECT }
    );
    const companyId = companies[0].id;

    // Update all existing Users to belong to this company
    await queryInterface.sequelize.query(
      `UPDATE "Users" SET "companyId" = ${companyId}, "updatedAt" = NOW() WHERE "companyId" IS NULL`
    );

    // Update all existing Departments to belong to this company
    await queryInterface.sequelize.query(
      `UPDATE "Departments" SET "companyId" = ${companyId}, "updatedAt" = NOW() WHERE "companyId" IS NULL`
    );

    // Update all existing Roles to belong to this company
    await queryInterface.sequelize.query(
      `UPDATE "Roles" SET "companyId" = ${companyId}, "updatedAt" = NOW() WHERE "companyId" IS NULL`
    );

    // Set the first user in ICT as company admin (assuming they exist)
    const ictDept = await queryInterface.sequelize.query(
      `SELECT id FROM "Departments" WHERE name = 'ICT' AND "companyId" = ${companyId} LIMIT 1`,
      { type: Sequelize.QueryTypes.SELECT }
    );

    if (ictDept.length > 0) {
      await queryInterface.sequelize.query(
        `UPDATE "Users" SET "isCompanyAdmin" = true, "updatedAt" = NOW() 
         WHERE "departmentId" = ${ictDept[0].id} AND "companyId" = ${companyId} 
         LIMIT 1`
      );
    }

    console.log(`Testing Company created with ID: ${companyId}`);
    console.log('All existing users, departments, and roles have been assigned to Testing Company');
  },

  async down(queryInterface, Sequelize) {
    // Get the company ID
    const companies = await queryInterface.sequelize.query(
      `SELECT id FROM "Companies" WHERE slug = 'testing-company'`,
      { type: Sequelize.QueryTypes.SELECT }
    );

    if (companies.length > 0) {
      const companyId = companies[0].id;

      // Remove company associations
      await queryInterface.sequelize.query(
        `UPDATE "Users" SET "companyId" = NULL, "isCompanyAdmin" = false WHERE "companyId" = ${companyId}`
      );
      await queryInterface.sequelize.query(
        `UPDATE "Departments" SET "companyId" = NULL WHERE "companyId" = ${companyId}`
      );
      await queryInterface.sequelize.query(
        `UPDATE "Roles" SET "companyId" = NULL WHERE "companyId" = ${companyId}`
      );

      // Delete the company
      await queryInterface.bulkDelete('Companies', { slug: 'testing-company' });
    }
  }
};

