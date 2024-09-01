const { DataTypes, Model } = require('sequelize');
const sequelize = require('../config/sequelizeConfig');

class Role extends Model {}

Role.init({
  name: {
    type: DataTypes.STRING,
    allowNull: false,
  },
}, {
  sequelize,
  modelName: 'Role',
  tableName: 'Roles',
  timestamps: true,
});

module.exports = Role;
