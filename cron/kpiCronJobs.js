const cron = require('node-cron');
const { 
  sendKpiReminderEmails, 
  processFeedbackRecommendations,
  checkKpiDeadlines,
  cleanupOldNotifications
} = require('./tasks');

// Run every Monday at 8 AM — remind staff to fill KPIs
cron.schedule('0 8 * * 1', async () => {
  console.log('[Cron] Sending KPI reminder emails...');
  await sendKpiReminderEmails();
});

// Run every day at 9 AM — check for approaching deadlines and overdue KPIs
cron.schedule('0 9 * * *', async () => {
  console.log('[Cron] Checking KPI deadlines...');
  await checkKpiDeadlines();
});

// Run every day at 9 PM — trigger AI feedback recommendations if not triggered yet
cron.schedule('0 21 * * *', async () => {
  console.log('[Cron] Processing unhandled feedback...');
  await processFeedbackRecommendations();
});

// Run every Sunday at 2 AM — cleanup old read notifications
cron.schedule('0 2 * * 0', async () => {
  console.log('[Cron] Cleaning up old notifications...');
  await cleanupOldNotifications();
});

console.log('[Cron] KPI cron jobs initialized');
