const { Notification, User, KPIAssignment, KPITemplate, Request, Circular } = require('../models');
const { Op } = require('sequelize');

// Get all notifications for the logged-in user
exports.getNotifications = async (req, res) => {
  try {
    const userId = req.user.id;
    const { limit = 20, offset = 0, unreadOnly = false } = req.query;

    const whereClause = { userId };
    if (unreadOnly === 'true') {
      whereClause.isRead = false;
    }

    const notifications = await Notification.findAndCountAll({
      where: whereClause,
      order: [['createdAt', 'DESC']],
      limit: parseInt(limit),
      offset: parseInt(offset)
    });

    // Get unread count
    const unreadCount = await Notification.count({
      where: { userId, isRead: false }
    });

    res.json({
      notifications: notifications.rows,
      total: notifications.count,
      unreadCount,
      hasMore: notifications.count > parseInt(offset) + parseInt(limit)
    });
  } catch (error) {
    console.error('Error fetching notifications:', error);
    res.status(500).json({ message: 'Failed to fetch notifications', error: error.message });
  }
};

// Mark notification as read
exports.markAsRead = async (req, res) => {
  try {
    const { notificationId } = req.params;
    const userId = req.user.id;

    const notification = await Notification.findOne({
      where: { id: notificationId, userId }
    });

    if (!notification) {
      return res.status(404).json({ message: 'Notification not found' });
    }

    await notification.update({ isRead: true });

    res.json({ message: 'Notification marked as read', notification });
  } catch (error) {
    console.error('Error marking notification as read:', error);
    res.status(500).json({ message: 'Failed to mark notification as read', error: error.message });
  }
};

// Mark all notifications as read
exports.markAllAsRead = async (req, res) => {
  try {
    const userId = req.user.id;

    await Notification.update(
      { isRead: true },
      { where: { userId, isRead: false } }
    );

    res.json({ message: 'All notifications marked as read' });
  } catch (error) {
    console.error('Error marking all notifications as read:', error);
    res.status(500).json({ message: 'Failed to mark notifications as read', error: error.message });
  }
};

// Delete a notification
exports.deleteNotification = async (req, res) => {
  try {
    const { notificationId } = req.params;
    const userId = req.user.id;

    const notification = await Notification.findOne({
      where: { id: notificationId, userId }
    });

    if (!notification) {
      return res.status(404).json({ message: 'Notification not found' });
    }

    await notification.destroy();

    res.json({ message: 'Notification deleted' });
  } catch (error) {
    console.error('Error deleting notification:', error);
    res.status(500).json({ message: 'Failed to delete notification', error: error.message });
  }
};

// Clear all read notifications
exports.clearReadNotifications = async (req, res) => {
  try {
    const userId = req.user.id;

    await Notification.destroy({
      where: { userId, isRead: true }
    });

    res.json({ message: 'Read notifications cleared' });
  } catch (error) {
    console.error('Error clearing notifications:', error);
    res.status(500).json({ message: 'Failed to clear notifications', error: error.message });
  }
};

// Get unread count only
exports.getUnreadCount = async (req, res) => {
  try {
    const userId = req.user.id;

    const count = await Notification.count({
      where: { userId, isRead: false }
    });

    res.json({ unreadCount: count });
  } catch (error) {
    console.error('Error getting unread count:', error);
    res.status(500).json({ message: 'Failed to get unread count', error: error.message });
  }
};

// ========== NOTIFICATION CREATION HELPERS ==========
// These can be called from other controllers or cron jobs

// Create a notification (internal helper)
const createNotification = async ({
  userId,
  type,
  title,
  message,
  referenceId = null,
  referenceType = null,
  metadata = null,
  priority = 'normal',
  actionUrl = null,
  expiresAt = null
}) => {
  try {
    const notification = await Notification.create({
      userId,
      type,
      title,
      message,
      referenceId,
      referenceType,
      metadata,
      priority,
      actionUrl,
      expiresAt
    });
    return notification;
  } catch (error) {
    console.error('Error creating notification:', error);
    return null;
  }
};

// Notify about new circular
exports.notifyCircularPublished = async (circular, departmentId = null) => {
  try {
    // Get all users (or users in specific department)
    const whereClause = departmentId ? { departmentId } : {};
    const users = await User.findAll({ where: whereClause, attributes: ['id'] });

    const notifications = users.map(user => ({
      userId: user.id,
      type: 'circular_published',
      title: 'New Circular Published',
      message: `A new circular "${circular.title}" has been published.`,
      referenceId: circular.id,
      referenceType: 'circular',
      actionUrl: `/circulars/${circular.id}`,
      metadata: { circularTitle: circular.title }
    }));

    await Notification.bulkCreate(notifications);
    return true;
  } catch (error) {
    console.error('Error notifying circular published:', error);
    return false;
  }
};

// Notify about request submission (to approvers)
exports.notifyRequestSubmitted = async (request, approverIds) => {
  try {
    const requester = await User.findByPk(request.userId, {
      attributes: ['firstName', 'surname']
    });

    const notifications = approverIds.map(approverId => ({
      userId: approverId,
      type: 'request_submitted',
      title: 'New Request Pending Approval',
      message: `${requester.firstName} ${requester.surname} submitted a request for "${request.itemName}".`,
      referenceId: request.id,
      referenceType: 'request',
      priority: 'high',
      actionUrl: `/requests/${request.id}`,
      metadata: {
        requesterId: request.userId,
        requesterName: `${requester.firstName} ${requester.surname}`,
        itemName: request.itemName,
        amount: request.amount
      }
    }));

    await Notification.bulkCreate(notifications);
    return true;
  } catch (error) {
    console.error('Error notifying request submitted:', error);
    return false;
  }
};

// Notify about request approval
exports.notifyRequestApproved = async (request, approverName) => {
  try {
    await createNotification({
      userId: request.userId,
      type: 'request_approved',
      title: 'Request Approved',
      message: `Your request for "${request.itemName}" has been approved by ${approverName}.`,
      referenceId: request.id,
      referenceType: 'request',
      priority: 'normal',
      actionUrl: `/requests/${request.id}`,
      metadata: { approverName, itemName: request.itemName }
    });
    return true;
  } catch (error) {
    console.error('Error notifying request approved:', error);
    return false;
  }
};

// Notify about request rejection
exports.notifyRequestRejected = async (request, rejecterName, reason = '') => {
  try {
    await createNotification({
      userId: request.userId,
      type: 'request_rejected',
      title: 'Request Rejected',
      message: `Your request for "${request.itemName}" has been rejected by ${rejecterName}.${reason ? ` Reason: ${reason}` : ''}`,
      referenceId: request.id,
      referenceType: 'request',
      priority: 'high',
      actionUrl: `/requests/${request.id}`,
      metadata: { rejecterName, itemName: request.itemName, reason }
    });
    return true;
  } catch (error) {
    console.error('Error notifying request rejected:', error);
    return false;
  }
};

// Notify about KPI assignment
exports.notifyKpiAssigned = async (kpiAssignment) => {
  try {
    const template = await KPITemplate.findByPk(kpiAssignment.kpiTemplateId);
    const assigner = await User.findByPk(kpiAssignment.assignedBy, {
      attributes: ['firstName', 'surname']
    });

    await createNotification({
      userId: kpiAssignment.staffId,
      type: 'kpi_assigned',
      title: 'New KPI Assigned',
      message: `${assigner.firstName} ${assigner.surname} assigned you a new KPI: "${template.title}".`,
      referenceId: kpiAssignment.id,
      referenceType: 'kpi_assignment',
      priority: 'high',
      actionUrl: `/kpi/${kpiAssignment.id}`,
      metadata: {
        kpiTitle: template.title,
        targetValue: kpiAssignment.targetValue,
        dueDate: kpiAssignment.dueDate,
        assignerName: `${assigner.firstName} ${assigner.surname}`
      }
    });
    return true;
  } catch (error) {
    console.error('Error notifying KPI assigned:', error);
    return false;
  }
};

// Notify manager about KPI report submission
exports.notifyKpiReportSubmitted = async (report, managerId) => {
  try {
    const staff = await User.findByPk(report.staffId, {
      attributes: ['firstName', 'surname']
    });
    const kpiAssignment = await KPIAssignment.findByPk(report.kpiAssignmentId, {
      include: [{ model: KPITemplate }]
    });

    await createNotification({
      userId: managerId,
      type: 'kpi_report_submitted',
      title: 'KPI Report Submitted',
      message: `${staff.firstName} ${staff.surname} submitted a report for "${kpiAssignment.KPITemplate.title}".`,
      referenceId: report.id,
      referenceType: 'kpi_report',
      actionUrl: `/manager/kpi/${kpiAssignment.id}/reports`,
      metadata: {
        staffName: `${staff.firstName} ${staff.surname}`,
        kpiTitle: kpiAssignment.KPITemplate.title,
        actualValue: report.actualValue
      }
    });
    return true;
  } catch (error) {
    console.error('Error notifying KPI report submitted:', error);
    return false;
  }
};

// Notify staff about feedback received
exports.notifyFeedbackReceived = async (feedback, staffId, managerName, kpiTitle) => {
  try {
    await createNotification({
      userId: staffId,
      type: 'kpi_feedback_received',
      title: 'Feedback Received',
      message: `${managerName} provided feedback on your KPI: "${kpiTitle}".`,
      referenceId: feedback.id,
      referenceType: 'feedback',
      actionUrl: `/kpi/feedback/${feedback.kpiAssignmentId}`,
      metadata: { managerName, kpiTitle }
    });
    return true;
  } catch (error) {
    console.error('Error notifying feedback received:', error);
    return false;
  }
};

// Notify about KPI deadline reminder
exports.notifyKpiReminder = async (kpiAssignment, daysUntilDue) => {
  try {
    const template = await KPITemplate.findByPk(kpiAssignment.kpiTemplateId);

    await createNotification({
      userId: kpiAssignment.staffId,
      type: 'kpi_reminder',
      title: 'KPI Deadline Approaching',
      message: `Your KPI "${template.title}" is due in ${daysUntilDue} day${daysUntilDue > 1 ? 's' : ''}. Current progress: ${kpiAssignment.progress || 0}%`,
      referenceId: kpiAssignment.id,
      referenceType: 'kpi_assignment',
      priority: daysUntilDue <= 3 ? 'urgent' : 'high',
      actionUrl: `/kpi/${kpiAssignment.id}`,
      metadata: {
        kpiTitle: template.title,
        dueDate: kpiAssignment.dueDate,
        daysUntilDue
      },
      expiresAt: kpiAssignment.dueDate
    });
    return true;
  } catch (error) {
    console.error('Error notifying KPI reminder:', error);
    return false;
  }
};

// Notify about overdue KPI
exports.notifyKpiOverdue = async (kpiAssignment) => {
  try {
    const template = await KPITemplate.findByPk(kpiAssignment.kpiTemplateId);

    await createNotification({
      userId: kpiAssignment.staffId,
      type: 'kpi_overdue',
      title: 'KPI Overdue',
      message: `Your KPI "${template.title}" is overdue. Please update your progress or contact your manager.`,
      referenceId: kpiAssignment.id,
      referenceType: 'kpi_assignment',
      priority: 'urgent',
      actionUrl: `/kpi/${kpiAssignment.id}`,
      metadata: {
        kpiTitle: template.title,
        dueDate: kpiAssignment.dueDate
      }
    });
    return true;
  } catch (error) {
    console.error('Error notifying KPI overdue:', error);
    return false;
  }
};

// Notify manager about feedback request
exports.notifyFeedbackRequest = async (feedbackRequest, managerId, staffName, kpiTitle) => {
  try {
    await createNotification({
      userId: managerId,
      type: 'feedback_request',
      title: 'Feedback Requested',
      message: `${staffName} is requesting feedback on their KPI: "${kpiTitle}".`,
      referenceId: feedbackRequest.id,
      referenceType: 'feedback',
      priority: 'high',
      actionUrl: `/manager/kpi/${feedbackRequest.kpiAssignmentId}`,
      metadata: { staffName, kpiTitle }
    });
    return true;
  } catch (error) {
    console.error('Error notifying feedback request:', error);
    return false;
  }
};

// Notify staff about feedback reply
exports.notifyFeedbackReply = async (staffId, managerName, kpiTitle, kpiAssignmentId) => {
  try {
    await createNotification({
      userId: staffId,
      type: 'feedback_reply',
      title: 'Feedback Reply Received',
      message: `${managerName} replied to your feedback request on "${kpiTitle}".`,
      referenceId: kpiAssignmentId,
      referenceType: 'kpi_assignment',
      actionUrl: `/kpi/feedback/${kpiAssignmentId}`,
      metadata: { managerName, kpiTitle }
    });
    return true;
  } catch (error) {
    console.error('Error notifying feedback reply:', error);
    return false;
  }
};

// Notify about AI insight
exports.notifyAiInsight = async (insight, userId, kpiTitle) => {
  try {
    await createNotification({
      userId,
      type: 'ai_insight',
      title: 'New AI Insight Available',
      message: `AI has generated new insights for your KPI: "${kpiTitle}".`,
      referenceId: insight.id,
      referenceType: 'insight',
      actionUrl: `/kpi/insights/${insight.kpiAssignmentId}`,
      metadata: { kpiTitle, insightType: insight.type }
    });
    return true;
  } catch (error) {
    console.error('Error notifying AI insight:', error);
    return false;
  }
};

// Bulk create notifications for cron jobs
exports.bulkCreateNotifications = async (notifications) => {
  try {
    await Notification.bulkCreate(notifications);
    return true;
  } catch (error) {
    console.error('Error bulk creating notifications:', error);
    return false;
  }
};

// Export createNotification for use in other modules
exports.createNotification = createNotification;

