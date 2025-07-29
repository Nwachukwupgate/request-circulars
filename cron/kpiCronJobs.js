const cron = require('node-cron');
const { sendKpiReminderEmails, processFeedbackRecommendations } = require('./tasks');

// Run every Monday at 8 AM — remind staff to fill KPIs
cron.schedule('0 8 * * 1', async () => {
  console.log('[Cron] Sending KPI reminder emails...');
  await sendKpiReminderEmails();
});

// Run every day at 9 PM — trigger AI feedback recommendations if not triggered yet
cron.schedule('0 21 * * *', async () => {
  console.log('[Cron] Processing unhandled feedback...');
  await processFeedbackRecommendations();
});
