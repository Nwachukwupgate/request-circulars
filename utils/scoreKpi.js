const KPIAssignment = require('../models/KPIAssignment');
const KPIReport = require('../models/KPIReport');
const KPITemplate = require('../models/KPITemplate');

async function calculateKpiScore(staffId, period = 'monthly') {
  const assignments = await KPIAssignment.findAll({ where: { staffId } });

  const scores = [];

  for (const assignment of assignments) {
    const template = await KPITemplate.findByPk(assignment.kpiTemplateId);
    const report = await KPIReport.findOne({
      where: {
        staffId,
        kpiTemplateId: assignment.kpiTemplateId,
        period,
      },
      order: [['reportDate', 'DESC']], // Get most recent
    });

    if (!report) continue;

    const actual = report.actualValue;
    const target = assignment.targetValue;
    let score = (actual / target) * 100;

    // Cap score at 100 for percentage metrics
    if (template.metricType === 'percentage' && score > 100) score = 100;

    scores.push({
      kpi: template.title,
      actual,
      target,
      score: Math.round(score),
      metricType: template.metricType,
    });
  }

  return scores;
}

module.exports = calculateKpiScore;
