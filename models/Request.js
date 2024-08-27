const { DataTypes } = require('sequelize');
const sequelize = require('../config/sequelizeConfig');
const User = require('./User');
const Department = require('./Department'); // Assuming a Department model exists

const Request = sequelize.define('Request', {
  itemName: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  itemDescription: {
    type: DataTypes.TEXT,
    allowNull: false,
  },
  amount: {
    type: DataTypes.FLOAT,
    allowNull: false,
  },
  dateNeeded: {
    type: DataTypes.DATE,
    allowNull: false,
  },
  imageUrl: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  status: {
    type: DataTypes.ENUM('pending', 'approved', 'rejected', 'paid'),
    defaultValue: 'pending',
  },
  departmentId: {
    type: DataTypes.INTEGER,
    allowNull: true, // Make this allowNull: false if departmentId is mandatory
  },
  userId: {
    type: DataTypes.INTEGER,
    allowNull: false,
  },
});

// Define associations
Request.belongsTo(User, { foreignKey: 'userId' });
Request.belongsTo(Department, { foreignKey: 'departmentId' });

module.exports = Request;
