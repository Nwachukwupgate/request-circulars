const KPIReport = require('../models/KPIReport');
const KPIAssignment = require('../models/KPIAssignment');
const calculateKpiScore = require('./scoreKpi');
const getLeaderboard = require('./leaderboard');
const KPIFeedback = require('../models/KPIFeedback');

async function getDashboardData(user, period = 'monthly') {
  const isAdmin = user.role === 'admin' || user.role === 'hod';

  let staffId = user.id;
  let scores = [];
  let reports = [];

  if (isAdmin && user.departmentId) {
    reports = await KPIReport.findAll({
      where: { period },
      include: ['user'], // add user model relation if needed
    });

    const grouped = {};
    for (const report of reports) {
      if (!grouped[report.staffId]) grouped[report.staffId] = [];
      grouped[report.staffId].push(report);
    }

    for (const staff in grouped) {
      const total = grouped[staff].reduce((sum, r) => sum + r.actualValue, 0);
      scores.push({
        staffId: staff,
        avgScore: total / grouped[staff].length,
      });
    }
  } else {
    const scoreDetails = await calculateKpiScore(staffId, period);
    const totalScore = scoreDetails.reduce((sum, s) => sum + s.score, 0);
    const avgScore = scoreDetails.length ? totalScore / scoreDetails.length : 0;
    scores = [{ staffId, avgScore }];
    reports = await KPIReport.findAll({ where: { staffId, period } });
  }

  const leaderboard = await getLeaderboard(period);
  const feedbackCount = await KPIFeedback.count({ where: { reportId: reports.map(r => r.id) } });

  const totalKpis = reports.length;
  const kpisMet = reports.filter(r => r.actualValue >= 1.0).length; // simplistic scoring

  return {
    averageScore: scores[0]?.avgScore || 0,
    totalKpis,
    kpisMet,
    kpisNotMet: totalKpis - kpisMet,
    feedbackCount,
    leaderboardPreview: leaderboard.slice(0, 5),
    graphData: reports.map(r => ({
      date: r.reportDate,
      score: r.actualValue,
    })),
  };
}

module.exports = getDashboardData;
