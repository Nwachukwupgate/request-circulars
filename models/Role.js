const { DataTypes, Model } = require('sequelize');
const sequelize = require('../config/sequelizeConfig');

class Role extends Model {}

Role.init({
  companyId: {
    type: DataTypes.INTEGER,
    allowNull: true,
    references: {
      model: 'Companies',
      key: 'id'
    },
    comment: 'Tenant/Company this role belongs to'
  },
  name: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  permissions: {
    type: DataTypes.JSONB,
    allowNull: true,
    defaultValue: {},
    comment: 'Role-based permissions'
  },
}, {
  sequelize,
  modelName: 'Role',
  tableName: 'Roles',
  timestamps: true,
});

module.exports = Role;
