const cron = require('node-cron');
const { User } = require('../models/User');
const { Request } = require('../models/Request');
const { Circular } = require('../models/Circular');
const { DailyStats } = require('../models/DailyStats');

const updateDailyStats = async () => {
  const today = new Date().toISOString().split('T')[0];

  try {
    const totalEmployees = await User?.count();
    const totalRejectedRequests = await Request?.count({ where: { status: 'rejected' } });
    const totalApprovedRequests = await Request?.count({ where: { status: 'approved' } });
    const totalCirculars = await Circular?.count();

    await DailyStats?.upsert({
      date: today,
      totalEmployees,
      totalRejectedRequests,
      totalApprovedRequests,
      totalCirculars
    });
  } catch (error) {
    console.error('Error updating daily stats:', error);
  }
};

// Schedule the task to run at midnight every day
cron.schedule('0 0 * * *', updateDailyStats);

module.exports = updateDailyStats;
