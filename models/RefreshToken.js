const { DataTypes, Model } = require('sequelize');
const sequelize = require('../config/sequelizeConfig');
const crypto = require('crypto');

class RefreshToken extends Model {
  // Generate a new refresh token
  static generateToken() {
    return crypto.randomBytes(64).toString('hex');
  }

  // Check if token is expired
  isExpired() {
    return new Date() > this.expiresAt;
  }
}

RefreshToken.init({
  token: {
    type: DataTypes.STRING(255),
    allowNull: false,
    unique: true
  },
  userId: {
    type: DataTypes.INTEGER,
    allowNull: false,
    references: {
      model: 'Users',
      key: 'id'
    }
  },
  expiresAt: {
    type: DataTypes.DATE,
    allowNull: false
  },
  isRevoked: {
    type: DataTypes.BOOLEAN,
    defaultValue: false
  },
  userAgent: {
    type: DataTypes.STRING(500),
    allowNull: true,
    comment: 'Browser/device info for security tracking'
  },
  ipAddress: {
    type: DataTypes.STRING(50),
    allowNull: true
  },
  lastUsedAt: {
    type: DataTypes.DATE,
    allowNull: true
  }
}, {
  sequelize,
  modelName: 'RefreshToken',
  tableName: 'RefreshTokens',
  timestamps: true,
  indexes: [
    { fields: ['token'] },
    { fields: ['userId'] },
    { fields: ['expiresAt'] }
  ]
});

module.exports = RefreshToken;

