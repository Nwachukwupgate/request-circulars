const { KPIAssignment, KPIReport, KPITemplate, Department, User } = require('../models');

async function fetchKpiAssignment(userId, kpiAssignmentId) {
  return KPIAssignment.findOne({
    where: { id: kpiAssignmentId, staffId: userId },
    include: [
      {
        model: KPITemplate,
        attributes: ['id', 'title', 'description', 'metricType', 'departmentId'],
        include: [
          { model: Department, attributes: ['id', 'name'] },
          { model: User, as: 'creator', attributes: ['id', 'firstName', 'surname'] }
        ]
      },
      {
        model: User,
        as: 'staff',
        attributes: ['id', 'firstName', 'surname', 'email']
      }
    ]
  });
}

async function fetchReports(userId, kpiAssignmentId) {
  return KPIReport.findAll({
    where: { kpiAssignmentId, staffId: userId },
    order: [['reportDate', 'DESC']],
    attributes: ['id', 'actualValue', 'period', 'reportDate', 'notes', 'createdAt']
  });
}

function calculateStatistics(kpiAssignment, reports) {
  let currentValue = 0, avgValue = 0, bestValue = 0, trend = 0, totalValue = 0;

  if (reports.length > 0) {
    currentValue = reports[0].actualValue; // Latest report value
    totalValue = reports.reduce((sum, r) => sum + r.actualValue, 0); // Sum of all reports
    avgValue = totalValue / reports.length;
    bestValue = Math.max(...reports.map(r => r.actualValue));

    if (reports.length > 1) {
      const previousValue = reports[1].actualValue;
      trend = currentValue - previousValue;
    }
  }

  // Progress calculation: use totalValue (cumulative) vs targetValue
  // When totalValue >= targetValue, progress should be exactly 100
  let progress = 0;
  if (kpiAssignment.targetValue > 0) {
    progress = (totalValue / kpiAssignment.targetValue) * 100;
    progress = Math.min(100, Math.round(progress * 100) / 100); // Cap at 100, round to 2 decimals
  }

  return { currentValue, avgValue, bestValue, trend, progress, totalValue };
}

function buildResponse(kpiAssignment, reports, stats) {
  const { currentValue, avgValue, bestValue, progress, trend, totalValue } = stats;

  return {
    template: {
      id: kpiAssignment.KPITemplate.id,
      title: kpiAssignment.KPITemplate.title,
      description: kpiAssignment.KPITemplate.description,
      metricType: kpiAssignment.KPITemplate.metricType,
      departmentId: kpiAssignment.KPITemplate.departmentId,
      department: kpiAssignment.KPITemplate.Department?.name,
      createdBy: kpiAssignment.KPITemplate.creator
        ? {
            id: kpiAssignment.KPITemplate.creator.id,
            name: `${kpiAssignment.KPITemplate.creator.firstName} ${kpiAssignment.KPITemplate.creator.surname}`
          }
        : null
    },
    assignment: {
      id: kpiAssignment.id,
      staffId: kpiAssignment.staffId,
      targetValue: kpiAssignment.targetValue,
      assignedAt: kpiAssignment.assignedAt,
      dueDate: kpiAssignment.dueDate,
      priorityLevel: kpiAssignment.priorityLevel,
      description: kpiAssignment.description,
      status: kpiAssignment.status,
      assignedBy: kpiAssignment.assignedBy
    },
    staff: {
      id: kpiAssignment.staff.id,
      firstName: kpiAssignment.staff.firstName,
      surname: kpiAssignment.staff.surname,
      email: kpiAssignment.staff.email
    },
    totalValue: parseFloat(totalValue.toFixed(2)),
    currentValue: parseFloat(currentValue.toFixed(2)),
    avgValue: parseFloat(avgValue.toFixed(2)),
    bestValue: parseFloat(bestValue.toFixed(2)),
    progress: parseFloat(progress.toFixed(2)),
    trend: trend > 0 ? `+${trend.toFixed(1)}` : trend.toFixed(1),
    lastUpdated: reports.length > 0 ? reports[0].reportDate : kpiAssignment.createdAt,
    reports: reports.map(r => ({
      id: r.id,
      actualValue: r.actualValue,
      period: r.period,
      reportDate: r.reportDate,
      notes: r.notes,
      createdAt: r.createdAt,
      progressPercentage: kpiAssignment.targetValue > 0 
        ? Math.min(100, (r.actualValue / kpiAssignment.targetValue) * 100) 
        : 0
    })),
    statistics: {
      totalReports: reports.length,
      averageValue: avgValue,
      bestPerformance: bestValue,
      currentProgress: progress,
      targetAchieved: progress >= 100
    }
  };
}

async function getKpiDetailsForUser(userId, kpiAssignmentId) {
  const kpiAssignment = await fetchKpiAssignment(userId, kpiAssignmentId);
  if (!kpiAssignment) return null;

  const reports = await fetchReports(userId, kpiAssignmentId);
  const stats = calculateStatistics(kpiAssignment, reports);
  return buildResponse(kpiAssignment, reports, stats);
}

module.exports = { getKpiDetailsForUser };
