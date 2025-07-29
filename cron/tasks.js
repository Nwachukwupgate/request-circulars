const KPIAssignment = require('../models/KPIAssignment');
const KPIReport = require('../models/KPIReport');
const User = require('../models/User');
const KPIFeedback = require('../models/KPIFeedback');
const RecommendedResource = require('../models/RecommendedResource');
const { recommendResources } = require('../utils/recommendResources');
const sendEmail = require('../utils/sendEmail'); // You should already have this

exports.sendKpiReminderEmails = async () => {
  const now = new Date();
  const staffList = await User.findAll({ where: { role: 'staff' } });

  for (const staff of staffList) {
    const assignedKPIs = await KPIAssignment.findAll({ where: { staffId: staff.id } });

    if (!assignedKPIs.length) continue;

    await sendEmail({
      to: staff.email,
      subject: 'Reminder: Submit Your KPI Reports',
      html: `
        <p>Hi ${staff.fullname},</p>
        <p>This is a gentle reminder to submit your KPI reports for the week.</p>
        <p>Kindly login to your dashboard to do so.</p>
      `,
    });
  }
};

exports.processFeedbackRecommendations = async () => {
  const feedbacks = await KPIFeedback.findAll({
    where: { recommendation: null, systemFeedback: { [Op.ne]: null } },
  });

  const allResources = await RecommendedResource.findAll();

  for (const feedback of feedbacks) {
    const suggestions = await recommendResources(feedback.systemFeedback, allResources);
    const top = suggestions.map((r) => `- ${r.title}`).join('\n');

    feedback.recommendation = `Recommended resources based on your feedback:\n${top}`;
    await feedback.save();
  }
};
