'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('Companies', 'billingType', {
      type: Sequelize.ENUM('recurring', 'lifetime'),
      allowNull: false,
      defaultValue: 'recurring',
    });

    await queryInterface.addColumn('Companies', 'lifetimeOfferEnabled', {
      type: Sequelize.BOOLEAN,
      allowNull: false,
      defaultValue: false,
      comment: 'When true, company admin may purchase a lifetime license (support-granted only)',
    });

    await queryInterface.addColumn('Companies', 'lifetimePurchasedAt', {
      type: Sequelize.DATE,
      allowNull: true,
    });
  },

  async down(queryInterface) {
    await queryInterface.removeColumn('Companies', 'lifetimePurchasedAt');
    await queryInterface.removeColumn('Companies', 'lifetimeOfferEnabled');
    await queryInterface.removeColumn('Companies', 'billingType');
    await queryInterface.sequelize.query(
      'DROP TYPE IF EXISTS "enum_Companies_billingType";'
    );
  },
};
