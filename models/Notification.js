const { DataTypes, Model } = require('sequelize');
const sequelize = require('../config/sequelizeConfig');

class Notification extends Model {}

Notification.init({
  userId: {
    type: DataTypes.INTEGER,
    allowNull: false,
    comment: 'The user who receives the notification'
  },
  type: {
    type: DataTypes.ENUM(
      'circular_published',      // New circular published
      'request_submitted',       // Request submitted (for approvers)
      'request_approved',        // Request approved (for requester)
      'request_rejected',        // Request rejected (for requester)
      'kpi_assigned',           // New KPI assigned (for staff)
      'kpi_report_submitted',   // Staff submitted report (for manager)
      'kpi_feedback_received',  // Manager gave feedback (for staff)
      'kpi_reminder',           // KPI deadline reminder
      'kpi_overdue',            // KPI is overdue
      'feedback_request',       // Staff requested feedback (for manager)
      'feedback_reply',         // Manager replied to feedback request (for staff)
      'ai_insight',             // AI generated insight available
      'milestone_set',          // Milestone was set
      'system'                  // General system notification
    ),
    allowNull: false
  },
  title: {
    type: DataTypes.STRING(255),
    allowNull: false
  },
  message: {
    type: DataTypes.TEXT,
    allowNull: false
  },
  isRead: {
    type: DataTypes.BOOLEAN,
    defaultValue: false
  },
  // Reference fields for linking to related entities
  referenceId: {
    type: DataTypes.INTEGER,
    allowNull: true,
    comment: 'ID of the related entity (request, kpi, circular, etc.)'
  },
  referenceType: {
    type: DataTypes.ENUM('request', 'circular', 'kpi_assignment', 'kpi_report', 'feedback', 'insight'),
    allowNull: true
  },
  // Additional metadata
  metadata: {
    type: DataTypes.JSONB,
    allowNull: true,
    comment: 'Additional data like sender info, links, etc.'
  },
  // For notification priority/urgency
  priority: {
    type: DataTypes.ENUM('low', 'normal', 'high', 'urgent'),
    defaultValue: 'normal'
  },
  // Action URL for navigation
  actionUrl: {
    type: DataTypes.STRING(500),
    allowNull: true,
    comment: 'URL to navigate when notification is clicked'
  },
  // Expiry for time-sensitive notifications
  expiresAt: {
    type: DataTypes.DATE,
    allowNull: true
  }
}, {
  sequelize,
  modelName: 'Notification',
  tableName: 'Notifications',
  timestamps: true,
  indexes: [
    { fields: ['userId'] },
    { fields: ['isRead'] },
    { fields: ['type'] },
    { fields: ['createdAt'] }
  ]
});

module.exports = Notification;

