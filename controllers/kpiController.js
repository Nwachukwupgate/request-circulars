const  KPITemplate  = require("../models/KPITemplate");
const  KPIAssignment  = require("../models/KPIAssignment");
const  KPIReport  = require("../models/KPIReport");
const  KPIFeedback  = require("../models/KPIFeedback");
const Notification = require('../models/Notification');
const User = require('../models/User');
const calculateKpiScore = require('../utils/scoreKpi');
const getLeaderboard = require('../utils/leaderboard');
const Department = require('../models/Department');
const { Op } = require('sequelize');
const { startOfMonth, subMonths } = require('date-fns');
const kpiService = require('../services/kpiDetail');


function getKpiStyles(title) {
  const titleLower = title.toLowerCase();

  if (titleLower.includes('sales') || titleLower.includes('revenue')) {
    return { icon: 'TrendingUp', color: 'bg-blue-500', bgColor: 'bg-blue-50', textColor: 'text-blue-600', progressColor: 'bg-blue-500' };
  }
  if (titleLower.includes('customer') || titleLower.includes('satisfaction')) {
    return { icon: 'Users', color: 'bg-green-500', bgColor: 'bg-green-50', textColor: 'text-green-600', progressColor: 'bg-green-500' };
  }
  if (titleLower.includes('project') || titleLower.includes('completion')) {
    return { icon: 'CheckCircle', color: 'bg-orange-500', bgColor: 'bg-orange-50', textColor: 'text-orange-600', progressColor: 'bg-orange-500' };
  }
  return { icon: 'Target', color: 'bg-purple-500', bgColor: 'bg-purple-50', textColor: 'text-purple-600', progressColor: 'bg-purple-500' };
}

// ✅ Helper: Format KPI assignments into frontend structure
function formatKpiAssignments(assignments) {
  return assignments.map(assignment => {
    const reports = assignment.KPIReports || [];
    const latestReport = reports[0]; // Most recent report

    // Total value = sum of all report values (cumulative)
    const totalValue = reports.reduce((sum, r) => sum + (r.actualValue || 0), 0);
    
    // Current value = latest single report value
    const currentValue = latestReport ? latestReport.actualValue : 0;

    // Progress %: totalValue vs targetValue
    // When totalValue >= targetValue, progress = 100
    let progress = 0;
    if (assignment.targetValue > 0) {
      progress = (totalValue / assignment.targetValue) * 100;
      progress = Math.min(100, Math.round(progress * 100) / 100); // Cap at 100, 2 decimal precision
    }

    // Status determination
    let status = 'In Progress';
    let statusClass = 'bg-blue-100 text-blue-800 border-blue-200';

    if (assignment.status === 'completed' || progress >= 100) {
      status = 'Completed';
      statusClass = 'bg-green-100 text-green-800 border-green-200';
    } else if (assignment.dueDate && new Date(assignment.dueDate) < new Date() && progress < 100) {
      status = 'Overdue';
      statusClass = 'bg-red-100 text-red-800 border-red-200';
    } else if (reports.length === 0) {
      status = 'Not Started';
      statusClass = 'bg-gray-100 text-gray-800 border-gray-200';
    }

    const styles = getKpiStyles(assignment.KPITemplate.title);

    return {
      id: assignment.id,
      name: assignment.KPITemplate.title,
      description: assignment.description || assignment.KPITemplate.description,
      dueDate: assignment.dueDate ? new Date(assignment.dueDate).toISOString().split('T')[0] : null,
      status,
      statusClass,
      progress,
      targetValue: assignment.targetValue,
      actualValue: totalValue, // Use totalValue as the "actual value" shown to users
      currentValue, // Latest single report value
      totalValue, // Sum of all reports
      priorityLevel: assignment.priorityLevel,
      assignedAt: assignment.assignedAt,
      metricType: assignment.KPITemplate.metricType,
      reportsCount: reports.length,
      ...styles
    };
  });
}

// ✅ Helper: Build summary stats
function buildSummary(kpis) {
  const totalKpis = kpis.length;
  const completedKpis = kpis.filter(k => k.status === 'Completed').length;
  const inProgressKpis = kpis.filter(k => k.status === 'In Progress').length;
  const overdueKpis = kpis.filter(k => k.status === 'Overdue').length;
  const avgProgress = totalKpis > 0 ? Math.round(kpis.reduce((sum, k) => sum + k.progress, 0) / totalKpis) : 0;

  return { totalKpis, completedKpis, inProgressKpis, overdueKpis, avgProgress };
}

// ✅ Core logic: Fetch KPI data for a user
async function fetchUserKpiData(userId) {
  const user = await User.findByPk(userId, {
    include: [
      {
        model: KPIAssignment,
        foreignKey: 'staffId',
        include: [
          { model: KPITemplate, attributes: ['id', 'title', 'description', 'metricType'] },
          {
            model: KPIReport,
            as: 'KPIReports',
            attributes: ['id', 'actualValue', 'reportDate', 'notes'],
            order: [['reportDate', 'DESC']],
            // limit: 1
          }
        ]
      }
    ]
  });

  if (!user) return null;

  const kpis = formatKpiAssignments(user.KPIAssignments);
  const summary = buildSummary(kpis);

  return {
    user: { id: user.id, firstName: user.firstName, surname: user.surname, email: user.email },
    kpis,
    summary
  };
}

exports.createTemplate = async (req, res) => {
  try {
    const userId = req.user.id;
    const companyId = req.user?.companyId;

    if (!companyId) {
      return res.status(403).json({ message: 'Company context required' });
    }

    const user = await User.findOne({
      where: { id: userId, companyId },
      include: [
        { model: Role, as: 'role', where: { companyId }, required: false },
        { model: Department, as: 'department', where: { companyId }, required: false }
      ]
    });

    if (!user) return res.status(404).json({ message: 'User not found' });

    const deptName = user.department?.name.toLowerCase();
    const roleName = user.role?.name.toLowerCase();

    let departmentId = req.body.departmentId;

    if (roleName === 'hod') {
      departmentId = user.department.id;
    }

    if (deptName === 'executive' && !departmentId) {
      return res.status(400).json({ message: 'Department is required for executive users' });
    }

    // Verify department belongs to company
    if (departmentId) {
      const dept = await Department.findOne({
        where: { id: departmentId, companyId }
      });
      if (!dept) {
        return res.status(400).json({ message: 'Department does not belong to your company' });
      }
    }

    const kpi = await KPITemplate.create({
      title: req.body.title,
      description: req.body.description,
      metricType: req.body.metricType,
      departmentId,
      createdBy: userId
    });

    res.status(201).json({data: kpi, message:"Created Successfully"});
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
};

exports.getKpiTemplates = async (req, res) => {
  try {
    const { search = '', departmentId = '', metricType = '', page = 1, limit = 10 } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(limit);
    const companyId = req.user?.companyId;

    if (!companyId) {
      return res.status(403).json({ message: 'Company context required' });
    }

    const userId = req.user.id;
    const user = await User.findOne({
      where: { id: userId, companyId },
      include: [
        { model: Role, as: 'role', where: { companyId }, required: false },
        { model: Department, as: 'department', where: { companyId }, required: false }
      ]
    });

    // Get all company departments
    const companyDepartments = await Department.findAll({
      where: { companyId },
      attributes: ['id']
    });
    const companyDepartmentIds = companyDepartments.map(d => d.id);

    // Build filter conditions
    const whereConditions = {
      departmentId: { [Op.in]: companyDepartmentIds } // Only templates from company departments
    };

    if (search) {
      whereConditions[Op.and] = [
        { departmentId: { [Op.in]: companyDepartmentIds } },
        {
          [Op.or]: [
            { title: { [Op.iLike]: `%${search}%` } },
            { description: { [Op.iLike]: `%${search}%` } },
          ]
        }
      ];
    }

    if (metricType) {
      whereConditions.metricType = metricType;
    }

    // Filter by department
    if (user.department?.name !== 'Executive' && user.role?.name === 'HOD') {
      whereConditions.departmentId = user.department.id;
    } else if (departmentId) {
      // Verify department belongs to company
      if (companyDepartmentIds.includes(parseInt(departmentId))) {
        whereConditions.departmentId = departmentId;
      }
    }

    // Query KpiTemplates with pagination and filtering
    const { count, rows } = await KPITemplate.findAndCountAll({
      where: whereConditions,
      include: [
        {
          model: Department,
          attributes: ['id', 'name'],
          where: { companyId },
          required: true
        },
        {
          model: User,
          as: 'creator',
          attributes: ['id', 'firstName', 'surname'],
          where: { companyId },
          required: false
        },
      ],
      offset,
      limit: parseInt(limit),
      order: [['createdAt', 'DESC']],
    });

    const result = rows.map(kpi => ({
      id: kpi.id,
      title: kpi.title,
      description: kpi.description,
      metricType: kpi.metricType,
      assignmentCount: kpi.assignmentCount || 0,
      departmentId: kpi.departmentId,
      departmentName: kpi.Department?.name || '',
      createdAt: kpi.createdAt,
      createdByName: `${kpi.creator?.firstName || ''} ${kpi.creator?.surname || ''}`,
    }));

    res.json({
      data: result,
      pagination: {
        total: count,
        page: parseInt(page),
        limit: parseInt(limit),
        totalPages: Math.ceil(count / limit),
      },
    });
  } catch (error) {
    console.error('Error fetching KPI templates:', error);
    res.status(500).json({ message: 'Server Error' });
  }
};

exports.updateTemplate = async (req, res) => {
  try {
    const userId = req.user.id;
    const user = await User.findByPk(userId, {
      include: ['role', 'department']
    });

    if (!user) return res.status(404).json({ message: 'User not found' });

    const roleName = user.role?.name.toLowerCase();
    const deptName = user.department?.name.toLowerCase();

    const template = await KPITemplate.findByPk(req.params.id);

    if (!template) return res.status(404).json({ message: 'KPI Template not found' });

    // HOD can only update templates in their department
    if (roleName === 'hod' && template.departmentId !== user.department.id) {
      return res.status(403).json({ message: 'Unauthorized to update this template' });
    }

    // Executives can update any, but must specify departmentId
    if (deptName === 'executive' && req.body.departmentId === undefined) {
      return res.status(400).json({ message: 'Department is required for executive users' });
    }

    await template.update({
      title: req.body.title ?? template.title,
      description: req.body.description ?? template.description,
      metricType: req.body.metricType ?? template.metricType,
      departmentId: roleName === 'hod' ? user.department.id : req.body.departmentId ?? template.departmentId,
    });

    res.json({ data: template, message: 'Template updated successfully' });
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
};

exports.deleteTemplate = async (req, res) => {
  try {
    const userId = req.user.id;
    const user = await User.findByPk(userId, {
      include: ['role', 'department']
    });

    if (!user) return res.status(404).json({ message: 'User not found' });

    const roleName = user.role?.name.toLowerCase();

    const template = await KPITemplate.findByPk(req.params.id);

    if (!template) return res.status(404).json({ message: 'KPI Template not found' });

    // HOD can only delete templates from their department
    if (roleName === 'hod' && template.departmentId !== user.department.id) {
      return res.status(403).json({ message: 'Unauthorized to delete this template' });
    }

    await template.destroy();

    res.json({ message: 'Template deleted successfully' });
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
};

exports.listKpiTemplates = async (req, res) => {
  try {    
    const userId = req.user.id;
    const user = await User.findByPk(userId, {
      include: ['role', 'department']
    });

    const roleName = user?.role?.name?.toLowerCase() || '';
    const departmentName = user?.department?.name?.toLowerCase() || '';

    let whereCondition = {};

    // HOD: only their department's KPIs
    if (roleName === 'hod') {
      whereCondition.departmentId = user.department.id;
    } 
    // Executive: see all KPIs
    else if (departmentName !== 'executive') {
      return res.status(403).json({ message: 'Access denied. Only HODs and Executive department can view KPI templates.' });
    }

    const templates = await KPITemplate.findAll({
      where: whereCondition,
      include: [
        {
          model: Department,
          attributes: ['name'],
        },
      ],
      order: [['createdAt', 'DESC']],
    });

    const result = templates.map(kpi => ({
      id: kpi.id,
      name: kpi.title,
      category: kpi.Department?.name || 'Unknown',
      description: kpi.description,
    }));

    res.status(200).json(result);
  } catch (error) {
    console.error('Error listing KPI templates:', error);
    res.status(500).json({ message: 'Server Error' });
  }
};

exports.assignKPI = async (req, res) => {
  try {
    const { staffMember, template, targetValue, priority, description, dueDate } = req.body;
    console.log('Assigning KPI:', req.body);
    const assignedBy = req.user.id;

    if (!assignedBy) {
      return res.status(401).json({ message: 'Unauthorized: No user found in request' });
    }

    const kpiAssignment = await KPIAssignment.create({ staffId: staffMember, kpiTemplateId: template, targetValue, priorityLevel: priority, description, dueDate, assignedBy });

    // Get KPI template and assigner details for notification
    const kpiTemplate = await KPITemplate.findByPk(template);
    const assigner = await User.findByPk(assignedBy, { attributes: ['firstName', 'surname'] });

    // Create notification for staff member
    await Notification.create({
      userId: staffMember,
      type: 'kpi_assigned',
      title: 'New KPI Assigned',
      message: `${assigner.firstName} ${assigner.surname} assigned you a new KPI: "${kpiTemplate.title}". Target: ${targetValue}${dueDate ? `. Due: ${new Date(dueDate).toLocaleDateString()}` : ''}`,
      referenceId: kpiAssignment.id,
      referenceType: 'kpi_assignment',
      priority: priority === 'high' ? 'high' : 'normal',
      actionUrl: `/kpi/${kpiAssignment.id}`,
      metadata: {
        kpiTitle: kpiTemplate.title,
        targetValue,
        dueDate,
        assignerName: `${assigner.firstName} ${assigner.surname}`,
        priorityLevel: priority
      }
    });

    res.status(201).json({ message: 'KPI assigned successfully', data: kpiAssignment });
  } catch (error) {
    console.error('KPI Assignment Error:', error);
    res.status(500).json({ message: 'Server error during KPI assignment' });
  }
};

exports.getKPIDetailById = async (req, res) => {
  try {
    const { id } = req.params;

    const kpi = await KPITemplate.findByPk(id, {
      include: [
        {
          model: Department,
          attributes: ['id', 'name'],
        },
        {
          model: User,
          as: 'creator',
          attributes: ['id', 'firstName', 'surname'],
        },
      ],
    });

    if (!kpi) {
      return res.status(404).json({ message: 'KPI not found' });
    }

    const assignments = await KPIAssignment.findAll({
      where: { kpiTemplateId: id },
      include: [
        {
          model: User,
          as: 'staff',
          attributes: ['id', 'firstName', 'surname', 'email'],
        },
      ],
    });

    // Statistics
    const totalAssigned = assignments.length;
    const highPriorityCount = assignments.filter(a => a.priorityLevel === 'high').length;

    // Calculate avgTarget
    let sum = 0;

    assignments.forEach(a => {
      let rawValue = a.targetValue;

      // Remove % if present
      if (typeof rawValue === 'string' && rawValue.includes('%')) {
        rawValue = parseFloat(rawValue.replace('%', ''));
      }

      if (!isNaN(rawValue)) {
        sum += parseFloat(rawValue);
      }
    });

    const avgTargetRaw = totalAssigned > 0 ? (sum / totalAssigned).toFixed(1) : 0;
    const avgTarget =
      kpi.metricType === 'percentage' ? `${avgTargetRaw}%` : avgTargetRaw;

    // Format response
    const response = {
      id: kpi.id,
      title: kpi.title,
      description: kpi.description,
      metricType: kpi.metricType,
      departmentId: kpi.departmentId,
      departmentName: kpi.Department?.name || null,
      createdBy: kpi.createdBy,
      createdByName: `${kpi.creator.firstName} ${kpi.creator.surname}`,
      createdAt: kpi.createdAt,
      updatedAt: kpi.updatedAt,

      statistics: {
        totalAssigned,
        highPriorityCount,
        avgTarget,
      },

      assignments: assignments.map(a => {
        let rawValue = a.targetValue;

        // Remove % if present
        if (typeof rawValue === 'string' && rawValue.includes('%')) {
          rawValue = parseFloat(rawValue.replace('%', ''));
        }

        let formattedTargetValue;

        // Format targetValue based on metric type
        if (kpi.metricType === 'percentage') {
          formattedTargetValue = `${parseFloat(rawValue).toFixed(1)}%`;
        } else if (kpi.metricType === 'score') {
          formattedTargetValue = parseFloat(rawValue).toFixed(1);
        } else {
          formattedTargetValue = parseFloat(rawValue);
        }

        return {
          id: a.id,
          staffId: a.staffId,
          staffName: `${a.staff.firstName} ${a.staff.surname}`,
          staffEmail: a.staff.email,
          targetValue: formattedTargetValue,
          priorityLevel: a.priorityLevel,
          description: a.description,
          assignedAt: a.assignedAt,
          avatar: `${a.staff.firstName[0] ?? ''}${a.staff.surname[0] ?? ''}`.toUpperCase(),
        };
      }),
    };

    return res.status(200).json(response);
  } catch (err) {
    console.error('Error getting KPI details:', err);
    return res.status(500).json({ message: 'Server error' });
  }
};

// exports.getDashboardSummary = async (req, res) => {
//   try {
//     const { role, departmentId, id: userId } = req.user;
//     const { page = 1, limit = 10, search = '' } = req.query;
//     const offset = (page - 1) * limit;

//     console.log('Fetching dashboard summary for user:', userId, 'Role:', role, 'Department ID:', departmentId, 'Search:', search);

//     const user = await User.findByPk(userId, {
//       include: ['role', 'department']
//     });

//     const roleName = user?.role?.name?.toLowerCase() || '';
//     const departmentName = user?.department?.name?.toLowerCase() || '';

//     const isExecutive = roleName === 'executive';
//     const isHOD = roleName === 'hod';

//     const userWhere = {
//       ...(isExecutive ? {} : { departmentId })
//     };

//     if (search) {
//       userWhere[Op.or] = [
//         { firstName: { [Op.iLike]: `%${search}%` } },
//         { surname: { [Op.iLike]: `%${search}%` } }
//       ];
//     }

//     const sixMonthsAgo = subMonths(startOfMonth(new Date()), 5);
//     const users = await User.findAll({
//       where: userWhere,
//       include: [
//         { model: Department, attributes: ['name'], as: 'department' },
//         { model: KPIAssignment, include: [
//           {
//             model: KPIReport,
//             as: 'KPIReports',
//             required: false,
//             attributes: ['actualValue', 'createdAt'],
//             order: [['createdAt', 'DESC']]
//           }
//         ] }
//       ],
//       order: [['departmentId', 'ASC']],
//       offset,
//       limit: parseInt(limit)
//     });

//     let totalMembers = 0,
//         totalCompleted = 0,
//         totalAssigned = 0,
//         totalPerformance = 0,
//         exceedsCount = 0,
//         meetsCount = 0,
//         needsCount = 0;

//     const monthMap = {};
//     for (let i = 5; i >= 0; i--) {
//       const monthKey = subMonths(startOfMonth(new Date()), i).toISOString().slice(0, 7); // "YYYY-MM"
//       monthMap[monthKey] = { assigned: 0, completed: 0, actual: 0, target: 0 };
//     }

//     const teamSummary = users.map(user => {
//       const avatar = `${user.firstName[0]}${user.surname[0]}`.toUpperCase();
//       const kpis = user.KPIAssignments || [];

//       let completed = 0;
//       let actualTotal = 0;
//       let targetTotal = 0;
//       let lastReview = null;
//       let perfRating = '';

//       kpis.forEach(kpi => {
//         const reports = kpi.KPIReports || [];
//         const latestReport = reports.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))[0];
//         if (latestReport) {
//           lastReview = lastReview ? Math.max(lastReview, new Date(latestReport.createdAt)) : new Date(latestReport.createdAt);
//         }

//         let exceeded = 0, met = 0, needs = 0;

//         reports.forEach(report => {
//           if (report.actualValue > kpi.targetValue) exceeded++;
//           else if (report.actualValue === kpi.targetValue) met++;
//           else needs++;

//           actualTotal += report.actualValue;
//           targetTotal += kpi.targetValue;
//         });

//         if (reports.length) completed++;

//         exceedsCount += exceeded;
//         meetsCount += met;
//         needsCount += needs;
//       });

//       totalAssigned += kpis.length;
//       totalCompleted += completed;
//       totalMembers++;

//       let percentCompleted = kpis.length ? (completed / kpis.length) * 100 : 0;
//       let performanceTag = 'Needs Improvement';
//       if (actualTotal > targetTotal) performanceTag = 'Exceeds Expectations';
//       else if (actualTotal === targetTotal) performanceTag = 'Meets Expectations';

//       totalPerformance += (actualTotal / (targetTotal || 1)) * 5; // crude performance to 5 star scale

//       return {
//         name: `${user.firstName} ${user.surname}`,
//         department: user.department.name || 'Unknown',
//         avatar,
//         performance: performanceTag,
//         kpis: Math.round(percentCompleted),
//         lastReview,
//         color: performanceTag === 'Exceeds Expectations' ? 'success'
//               : performanceTag === 'Meets Expectations' ? 'info' : 'warning'
//       };
//     });

//     const completionRate = totalAssigned ? (totalCompleted / totalAssigned) * 100 : 0;
//     const averagePerformance = totalMembers ? totalPerformance / totalMembers : 0;

//     res.json({
//       dashboard: {
//         completionRate: Math.round(completionRate),
//         averagePerformance: Number(averagePerformance.toFixed(1)),
//         totalMembers,
//         exceedsCount,
//         meetsCount,
//         needsCount
//       },
//       team: teamSummary
//     });
//   } catch (error) {
//     console.error('Dashboard summary error:', error);
//     res.status(500).json({ message: 'Something went wrong' });
//   }
// };

exports.getDashboardSummary = async (req, res) => {
  try {
    const { role, departmentId, id: userId, companyId } = req.user;
    const { page = 1, limit = 10, search = '' } = req.query;
    const offset = (page - 1) * limit;

    if (!companyId) {
      return res.status(403).json({ message: 'Company context required' });
    }

    const user = await User.findOne({
      where: { id: userId, companyId },
      include: [
        { model: Role, as: 'role', where: { companyId }, required: false },
        { model: Department, as: 'department', where: { companyId }, required: false }
      ]
    });

    const roleName = user?.role?.name?.toLowerCase() || '';
    const isExecutive = roleName === 'executive';
    const userWhere = isExecutive ? { companyId } : { departmentId, companyId };

    if (search) {
      userWhere[Op.and] = [
        isExecutive ? { companyId } : { departmentId, companyId },
        {
          [Op.or]: [
            { firstName: { [Op.iLike]: `%${search}%` } },
            { surname: { [Op.iLike]: `%${search}%` } }
          ]
        }
      ];
    }

    const twelveMonthsAgo = subMonths(startOfMonth(new Date()), 11); // includes current month
    const users = await User.findAll({
      where: userWhere,
      include: [
        {
          model: Department,
          attributes: ['name'],
          as: 'department',
          where: { companyId },
          required: false
        },
        {
          model: KPIAssignment,
          include: [
            {
              model: KPIReport,
              as: 'KPIReports',
              required: false,
              where: {
                createdAt: {
                  [Op.gte]: twelveMonthsAgo
                }
              },
              attributes: ['actualValue', 'createdAt']
            }
          ]
        }
      ],
      offset,
      limit: parseInt(limit)
    });

    let totalMembers = 0, totalCompleted = 0, totalAssigned = 0;
    let totalPerformance = 0, exceedsCount = 0, meetsCount = 0, needsCount = 0;

    // 12-month map for trend calculation
    const monthMap12 = {};
    for (let i = 11; i >= 0; i--) {
      const monthKey = subMonths(startOfMonth(new Date()), i).toISOString().slice(0, 7);
      monthMap12[monthKey] = { assigned: 0, completed: 0, actual: 0, target: 0 };
    }

    const teamSummary = users.map(user => {
      const avatar = `${user.firstName[0]}${user.surname[0]}`.toUpperCase();
      const kpis = user.KPIAssignments || [];

      let completed = 0, actualTotal = 0, targetTotal = 0, lastReview = null;

      kpis.forEach(kpi => {
        const reports = kpi.KPIReports || [];
        if (reports.length) completed++;

        reports.forEach(report => {
          const monthKey = report.createdAt.toISOString().slice(0, 7);
          if (monthMap12[monthKey]) {
            monthMap12[monthKey].assigned++;
            monthMap12[monthKey].completed++;
            monthMap12[monthKey].actual += report.actualValue;
            monthMap12[monthKey].target += kpi.targetValue;
          }

          if (report.actualValue > kpi.targetValue) exceedsCount++;
          else if (report.actualValue === kpi.targetValue) meetsCount++;
          else needsCount++;

          actualTotal += report.actualValue;
          targetTotal += kpi.targetValue;

          if (!lastReview || new Date(report.createdAt) > new Date(lastReview)) {
            lastReview = new Date(report.createdAt);
          }
        });
      });

      totalAssigned += kpis.length;
      totalCompleted += completed;
      totalMembers++;
      totalPerformance += (actualTotal / (targetTotal || 1)) * 5;

      let performance = 'Needs Improvement';
      if (actualTotal > targetTotal) performance = 'Exceeds Expectations';
      else if (actualTotal === targetTotal) performance = 'Meets Expectations';

      const kpiCompletion = kpis.length ? (completed / kpis.length) * 100 : 0;
      const color =
        performance === 'Exceeds Expectations' ? 'success' :
        performance === 'Meets Expectations' ? 'info' : 'warning';

      return {
        name: `${user.firstName} ${user.surname}`,
        department: user.department?.name || 'Unknown',
        avatar,
        performance,
        kpis: Math.round(kpiCompletion),
        lastReview,
        color,
        id: user.id
      };
    });

    // Split last 12 months into prev 6 and curr 6
    const allMonths = Object.keys(monthMap12).sort(); // 12 months sorted
    const prev6 = allMonths.slice(0, 6);
    const curr6 = allMonths.slice(6);

    const calculateAvgRate = (months, key) => {
      const values = months.map(m => {
        const data = monthMap12[m];
        return data[key === 'performance' 
          ? 'target' 
          : 'assigned'] 
          ? (key === 'performance' 
              ? (data.actual / data.target) * 5 
              : (data.completed / data.assigned) * 100)
          : 0;
      });
      return values.reduce((a, b) => a + b, 0) / months.length;
    };

    const avgCompletionCurr = calculateAvgRate(curr6, 'completion');
    const avgCompletionPrev = calculateAvgRate(prev6, 'completion');
    const avgPerformanceCurr = calculateAvgRate(curr6, 'performance');
    const avgPerformancePrev = calculateAvgRate(prev6, 'performance');

    let completionTrend = null;

    if (avgCompletionPrev === 0 && avgCompletionCurr > 0) {
      completionTrend = Infinity; // Huge increase from 0
    } else if (avgCompletionPrev > 0) {
      completionTrend =
        ((avgCompletionCurr - avgCompletionPrev) / avgCompletionPrev) * 100;
    } else if (avgCompletionPrev === 0 && avgCompletionCurr === 0) {
      completionTrend = 0; // No change — both 0
    } else {
      completionTrend = null; // No meaningful trend
    }


    let performanceTrend = null;

    if (avgPerformancePrev === 0 && avgPerformanceCurr > 0) {
      performanceTrend = Infinity;
    } else if (avgPerformancePrev > 0) {
      performanceTrend =
        ((avgPerformanceCurr - avgPerformancePrev) / avgPerformancePrev) * 100;
    } else if (avgPerformancePrev === 0 && avgPerformanceCurr === 0) {
      performanceTrend = 0;
    } else {
      performanceTrend = null;
    }

    const months = curr6;
    const completionSeries = months.map(m => ({
      month: m,
      value: monthMap12[m].assigned ? (monthMap12[m].completed / monthMap12[m].assigned) * 100 : 0
    }));
    const performanceSeries = months.map(m => ({
      month: m,
      value: monthMap12[m].target ? (monthMap12[m].actual / monthMap12[m].target) * 5 : 0
    }));

    const completionRate = totalAssigned ? (totalCompleted / totalAssigned) * 100 : 0;
    const averagePerformance = totalMembers ? totalPerformance / totalMembers : 0;

    res.json({
      dashboard: {
        completionRate: Math.round(completionRate),
        averagePerformance: Number(averagePerformance.toFixed(1)),
        totalMembers,
        exceedsCount,
        meetsCount,
        needsCount,
        completionSeries,
        performanceSeries,
        completionTrend: Number(completionTrend.toFixed(1)),
        performanceTrend: Number(performanceTrend.toFixed(1))
      },
      team: teamSummary
    });
  } catch (error) {
    console.error('Dashboard summary error:', error);
    res.status(500).json({ message: 'Something went wrong' });
  }
};

exports.getKpiDetails = async (req, res) => {
  try {
    const { userId, kpiAssignmentId } = req.params;
    const data = await kpiService.getKpiDetailsForUser(userId, kpiAssignmentId);

    if (!data) return res.status(404).json({ message: 'KPI assignment not found' });
    res.json(data);
  } catch (error) {
    console.error('Error fetching KPI details:', error);
    res.status(500).json({ message: 'Something went wrong', error: error.message });
  }
};

exports.getMyKpiDetails = async (req, res) => {
  try {
    const { kpiAssignmentId } = req.params;
    const userId = req.user.id;
    const data = await kpiService.getKpiDetailsForUser(userId, kpiAssignmentId);

    if (!data) return res.status(404).json({ message: 'KPI assignment not found' });
    res.json(data);
  } catch (error) {
    console.error('Error fetching KPI details:', error);
    res.status(500).json({ message: 'Something went wrong', error: error.message });
  }
};

exports.getUsersKpi = async (req, res) => {
  try {
    const response = await fetchUserKpiData(req.params.id);
    if (!response) return res.status(404).json({ message: 'User not found' });
    res.json(response);
  } catch (error) {
    console.error('Error fetching user KPI:', error);
    res.status(500).json({ message: 'Something went wrong', error: error.message });
  }
};

exports.getMyKpis = async (req, res) => {
  try {
    const response = await fetchUserKpiData(req.user.id);
    if (!response) return res.status(404).json({ message: 'User not found' });
    res.json(response);
  } catch (error) {
    console.error('Error fetching my KPI:', error);
    res.status(500).json({ message: 'Something went wrong', error: error.message });
  }
};

exports.submitReport = async (req, res) => {
  try {
    const report = await KPIReport.create(req.body);
    res.status(201).json(report);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.generateFeedback = async (req, res) => {
  try {
    const report = await KPIReport.findByPk(req.body.reportId, {
      include: {
        model: KPIAssignment,
        include: [KPITemplate],
      },
    });

    const template = report.KPIAssignment.KPITemplate;
    const prompt = `A staff member was assigned the KPI: "${template.title}" with a target of ${report.KPIAssignment.targetValue}. They achieved ${report.actualValue}. Provide helpful and constructive feedback.`;

    const feedback = await generateAIResponse(prompt);

    const newFeedback = await KPIFeedback.create({
      reportId: report.id,
      systemFeedback: feedback,
    });

    res.json(newFeedback);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.getStaffKpiScores = async (req, res) => {
  try {
    const { staffId } = req.params;
    const { period } = req.query; // optional: weekly, monthly, quarterly

    const scores = await calculateKpiScore(staffId, period || 'monthly');
    res.json({ success: true, data: scores });
  } catch (error) {
    console.error('Error calculating KPI score:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

exports.getLeaderboard = async (req, res) => {
  try {
    const { period } = req.query; // optional

    const leaderboard = await getLeaderboard(period || 'monthly');

    res.json({ success: true, data: leaderboard });
  } catch (error) {
    console.error('Error fetching leaderboard:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

// Set milestone for KPI assignment
exports.setMilestone = async (req, res) => {
  try {
    const { kpiAssignmentId } = req.params;
    const { milestoneValue, milestoneNote, milestoneDate } = req.body;
    const userId = req.user.id;

    const assignment = await KPIAssignment.findOne({
      where: { id: kpiAssignmentId, staffId: userId }
    });

    if (!assignment) {
      return res.status(404).json({ message: 'KPI assignment not found or unauthorized' });
    }

    // Create a milestone report entry
    const milestoneReport = await KPIReport.create({
      staffId: userId,
      kpiTemplateId: assignment.kpiTemplateId,
      kpiAssignmentId: assignment.id,
      actualValue: milestoneValue,
      period: 'milestone',
      notes: milestoneNote || `Milestone set for ${milestoneDate || new Date().toISOString().split('T')[0]}`,
      reportDate: milestoneDate || new Date()
    });

    res.status(201).json({ 
      message: 'Milestone set successfully', 
      data: milestoneReport 
    });
  } catch (error) {
    console.error('Error setting milestone:', error);
    res.status(500).json({ message: 'Failed to set milestone', error: error.message });
  }
};

// Request feedback from manager
exports.requestFeedback = async (req, res) => {
  try {
    const { kpiAssignmentId } = req.params;
    const { message } = req.body;
    const userId = req.user.id;

    const assignment = await KPIAssignment.findOne({
      where: { id: kpiAssignmentId, staffId: userId },
      include: [
        { model: KPITemplate },
        { model: User, as: 'staff', attributes: ['firstName', 'surname', 'email'] }
      ]
    });

    if (!assignment) {
      return res.status(404).json({ message: 'KPI assignment not found or unauthorized' });
    }

    // Get manager (assignedBy user)
    const manager = await User.findByPk(assignment.assignedBy, {
      attributes: ['id', 'firstName', 'surname', 'email']
    });

    if (!manager) {
      return res.status(404).json({ message: 'Manager not found' });
    }

    // Get the latest report to attach feedback request to
    const latestReport = await KPIReport.findOne({
      where: { kpiAssignmentId: assignment.id },
      order: [['reportDate', 'DESC']]
    });

    let feedbackRequest = null;
    
    if (latestReport) {
      // Create feedback request attached to the latest report
      feedbackRequest = await KPIFeedback.create({
        reportId: latestReport.id,
        systemFeedback: null,
        managerComment: null,
        recommendation: `[FEEDBACK REQUEST] ${message || 'Staff requested feedback on this KPI.'}`
      });
    }

    // TODO: Send email notification to manager (can be implemented later)
    // await sendFeedbackRequestEmail(manager.email, assignment, message);

    res.status(201).json({ 
      message: 'Feedback request sent successfully',
      data: {
        id: feedbackRequest?.id || null,
        kpiTitle: assignment.KPITemplate.title,
        manager: `${manager.firstName} ${manager.surname}`,
        managerEmail: manager.email,
        requestedAt: new Date(),
        staffMessage: message
      }
    });
  } catch (error) {
    console.error('Error requesting feedback:', error);
    res.status(500).json({ message: 'Failed to request feedback', error: error.message });
  }
};

// Get performance history for a KPI assignment
exports.getPerformanceHistory = async (req, res) => {
  try {
    const { kpiAssignmentId } = req.params;
    const userId = req.user.id;

    const assignment = await KPIAssignment.findOne({
      where: { id: kpiAssignmentId, staffId: userId },
      include: [
        { model: KPITemplate, attributes: ['id', 'title', 'description', 'metricType'] }
      ]
    });

    if (!assignment) {
      return res.status(404).json({ message: 'KPI assignment not found or unauthorized' });
    }

    const reports = await KPIReport.findAll({
      where: { kpiAssignmentId },
      order: [['reportDate', 'DESC']],
      include: [
        {
          model: KPIFeedback,
          attributes: ['id', 'systemFeedback', 'managerComment', 'recommendation', 'createdAt']
        }
      ]
    });

    // Calculate statistics
    const values = reports.map(r => r.actualValue);
    const totalValue = values.reduce((sum, v) => sum + v, 0);
    const avgValue = values.length > 0 ? totalValue / values.length : 0;
    const maxValue = values.length > 0 ? Math.max(...values) : 0;
    const minValue = values.length > 0 ? Math.min(...values) : 0;

    // Calculate trend (comparing last 2 reports)
    let trend = 0;
    if (reports.length >= 2) {
      trend = reports[0].actualValue - reports[1].actualValue;
    }

    // Calculate progress consistently
    let currentProgress = 0;
    if (assignment.targetValue > 0) {
      currentProgress = (totalValue / assignment.targetValue) * 100;
      currentProgress = Math.min(100, Math.round(currentProgress * 100) / 100);
    }

    res.json({
      kpi: {
        id: assignment.id,
        title: assignment.KPITemplate.title,
        targetValue: assignment.targetValue,
        totalValue,
        currentProgress
      },
      statistics: {
        totalReports: reports.length,
        totalValue,
        avgValue: avgValue.toFixed(2),
        maxValue,
        minValue,
        trend,
        targetAchieved: currentProgress >= 100
      },
      reports: reports.map(r => ({
        id: r.id,
        actualValue: r.actualValue,
        period: r.period,
        notes: r.notes,
        reportDate: r.reportDate,
        feedback: r.KPIFeedback ? {
          systemFeedback: r.KPIFeedback.systemFeedback,
          managerComment: r.KPIFeedback.managerComment,
          recommendation: r.KPIFeedback.recommendation
        } : null
      }))
    });
  } catch (error) {
    console.error('Error fetching performance history:', error);
    res.status(500).json({ message: 'Failed to fetch performance history', error: error.message });
  }
};

