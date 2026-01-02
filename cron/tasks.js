const KPIAssignment = require('../models/KPIAssignment');
const KPIReport = require('../models/KPIReport');
const KPITemplate = require('../models/KPITemplate');
const User = require('../models/User');
const KPIFeedback = require('../models/KPIFeedback');
const RecommendedResource = require('../models/RecommendedResource');
const Notification = require('../models/Notification');
const { recommendResources } = require('../utils/recommendResources');
const sendEmail = require('../utils/sendEmail');
const { Op } = require('sequelize');

// Send KPI reminder emails and create notifications
exports.sendKpiReminderEmails = async () => {
  try {
    const now = new Date();
    const staffList = await User.findAll({ 
      include: [{ model: require('../models/Role'), as: 'role' }]
    });

    const notifications = [];

    for (const staff of staffList) {
      const assignedKPIs = await KPIAssignment.findAll({ 
        where: { 
          staffId: staff.id,
          status: { [Op.in]: ['pending', 'in_progress'] }
        },
        include: [{ model: KPITemplate }]
      });

      if (!assignedKPIs.length) continue;

      // Send email
      try {
        await sendEmail({
          to: staff.email,
          subject: 'Reminder: Submit Your KPI Reports',
          html: `
            <p>Hi ${staff.firstName || staff.fullname},</p>
            <p>This is a gentle reminder to submit your KPI reports for the week.</p>
            <p>You have ${assignedKPIs.length} active KPI(s) to update.</p>
            <p>Kindly login to your dashboard to do so.</p>
          `,
        });
      } catch (emailError) {
        console.error(`Failed to send email to ${staff.email}:`, emailError);
      }

      // Create notification for each KPI
      for (const kpi of assignedKPIs) {
        notifications.push({
          userId: staff.id,
          type: 'kpi_reminder',
          title: 'Weekly KPI Reminder',
          message: `Don't forget to update your KPI: "${kpi.KPITemplate?.title || 'Untitled KPI'}".`,
          referenceId: kpi.id,
          referenceType: 'kpi_assignment',
          priority: 'normal',
          actionUrl: `/kpi/${kpi.id}`
        });
      }
    }

    // Bulk create notifications
    if (notifications.length > 0) {
      await Notification.bulkCreate(notifications);
      console.log(`[Cron] Created ${notifications.length} reminder notifications`);
    }
  } catch (error) {
    console.error('[Cron] Error in sendKpiReminderEmails:', error);
  }
};

// Check for approaching deadlines and overdue KPIs
exports.checkKpiDeadlines = async () => {
  try {
    const now = new Date();
    const threeDaysFromNow = new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000);
    const sevenDaysFromNow = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

    const notifications = [];

    // Find KPIs due in the next 7 days
    const upcomingKPIs = await KPIAssignment.findAll({
      where: {
        status: { [Op.in]: ['pending', 'in_progress'] },
        dueDate: {
          [Op.between]: [now, sevenDaysFromNow]
        }
      },
      include: [{ model: KPITemplate }]
    });

    for (const kpi of upcomingKPIs) {
      const dueDate = new Date(kpi.dueDate);
      const daysUntilDue = Math.ceil((dueDate - now) / (1000 * 60 * 60 * 24));
      
      // Only notify if not already notified today for this KPI
      const existingNotification = await Notification.findOne({
        where: {
          userId: kpi.staffId,
          referenceId: kpi.id,
          type: 'kpi_reminder',
          createdAt: {
            [Op.gte]: new Date(now.setHours(0, 0, 0, 0))
          }
        }
      });

      if (!existingNotification) {
        notifications.push({
          userId: kpi.staffId,
          type: 'kpi_reminder',
          title: daysUntilDue <= 3 ? '⚠️ KPI Deadline Approaching!' : 'KPI Deadline Reminder',
          message: `Your KPI "${kpi.KPITemplate?.title}" is due in ${daysUntilDue} day${daysUntilDue !== 1 ? 's' : ''}.`,
          referenceId: kpi.id,
          referenceType: 'kpi_assignment',
          priority: daysUntilDue <= 3 ? 'urgent' : 'high',
          actionUrl: `/kpi/${kpi.id}`,
          metadata: { daysUntilDue, dueDate: kpi.dueDate }
        });
      }
    }

    // Find overdue KPIs
    const overdueKPIs = await KPIAssignment.findAll({
      where: {
        status: { [Op.in]: ['pending', 'in_progress'] },
        dueDate: { [Op.lt]: now }
      },
      include: [{ model: KPITemplate }]
    });

    for (const kpi of overdueKPIs) {
      // Check if already notified today
      const existingNotification = await Notification.findOne({
        where: {
          userId: kpi.staffId,
          referenceId: kpi.id,
          type: 'kpi_overdue',
          createdAt: {
            [Op.gte]: new Date(new Date().setHours(0, 0, 0, 0))
          }
        }
      });

      if (!existingNotification) {
        // Update KPI status to overdue
        await kpi.update({ status: 'overdue' });

        notifications.push({
          userId: kpi.staffId,
          type: 'kpi_overdue',
          title: '🚨 KPI Overdue',
          message: `Your KPI "${kpi.KPITemplate?.title}" is now overdue. Please update your progress immediately.`,
          referenceId: kpi.id,
          referenceType: 'kpi_assignment',
          priority: 'urgent',
          actionUrl: `/kpi/${kpi.id}`
        });

        // Also notify the manager
        if (kpi.assignedBy) {
          const staff = await User.findByPk(kpi.staffId, { attributes: ['firstName', 'surname'] });
          notifications.push({
            userId: kpi.assignedBy,
            type: 'kpi_overdue',
            title: 'Staff KPI Overdue',
            message: `${staff.firstName} ${staff.surname}'s KPI "${kpi.KPITemplate?.title}" is now overdue.`,
            referenceId: kpi.id,
            referenceType: 'kpi_assignment',
            priority: 'high',
            actionUrl: `/manager/kpi/${kpi.id}`
          });
        }
      }
    }

    if (notifications.length > 0) {
      await Notification.bulkCreate(notifications);
      console.log(`[Cron] Created ${notifications.length} deadline/overdue notifications`);
    }
  } catch (error) {
    console.error('[Cron] Error in checkKpiDeadlines:', error);
  }
};

// Process feedback recommendations
exports.processFeedbackRecommendations = async () => {
  try {
    const feedbacks = await KPIFeedback.findAll({
      where: { 
        recommendation: null, 
        systemFeedback: { [Op.ne]: null } 
      },
      include: [{
        model: KPIReport,
        as: 'report',
        include: [{
          model: KPIAssignment,
          as: 'kpiAssignment',
          include: [KPITemplate]
        }]
      }]
    });

    const allResources = await RecommendedResource.findAll();
    const notifications = [];

    for (const feedback of feedbacks) {
      try {
        const suggestions = await recommendResources(feedback.systemFeedback, allResources);
        const top = suggestions.map((r) => `- ${r.title}`).join('\n');

        feedback.recommendation = `Recommended resources based on your feedback:\n${top}`;
        await feedback.save();

        // Create notification for the staff member
        if (feedback.report?.kpiAssignment?.staffId) {
          notifications.push({
            userId: feedback.report.kpiAssignment.staffId,
            type: 'ai_insight',
            title: 'New Learning Recommendations',
            message: `AI has generated new learning resources based on your KPI feedback for "${feedback.report.kpiAssignment.KPITemplate?.title}".`,
            referenceId: feedback.id,
            referenceType: 'feedback',
            priority: 'normal',
            actionUrl: `/kpi/feedback/${feedback.report.kpiAssignment.id}`
          });
        }
      } catch (feedbackError) {
        console.error(`[Cron] Error processing feedback ${feedback.id}:`, feedbackError);
      }
    }

    if (notifications.length > 0) {
      await Notification.bulkCreate(notifications);
      console.log(`[Cron] Created ${notifications.length} AI recommendation notifications`);
    }
  } catch (error) {
    console.error('[Cron] Error in processFeedbackRecommendations:', error);
  }
};

// Clean up old read notifications (older than 30 days)
exports.cleanupOldNotifications = async () => {
  try {
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    
    const deleted = await Notification.destroy({
      where: {
        isRead: true,
        createdAt: { [Op.lt]: thirtyDaysAgo }
      }
    });

    console.log(`[Cron] Cleaned up ${deleted} old notifications`);
  } catch (error) {
    console.error('[Cron] Error in cleanupOldNotifications:', error);
  }
};
