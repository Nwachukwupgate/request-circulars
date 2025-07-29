const User = require('../models/User'); // assumes you have a User model
const calculateKpiScore = require('./scoreKpi');

async function getLeaderboard(period = 'monthly') {
  const users = await User.findAll({ where: { role: 'staff' } }); // filter only staff
  const leaderboard = [];

  for (const user of users) {
    const scores = await calculateKpiScore(user.id, period);

    if (scores.length === 0) continue;

    const total = scores.reduce((sum, s) => sum + s.score, 0);
    const avgScore = total / scores.length;

    leaderboard.push({
      staffId: user.id,
      name: user.fullName || `${user.firstName} ${user.lastName}`,
      averageScore: Math.round(avgScore),
      kpisTracked: scores.length,
    });
  }

  // Sort descending
  leaderboard.sort((a, b) => b.averageScore - a.averageScore);

  return leaderboard;
}

module.exports = getLeaderboard;
