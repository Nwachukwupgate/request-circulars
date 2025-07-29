const  KPITemplate  = require("../models/KPITemplate");
const  KPIAssignment  = require("../models/KPIAssignment");
const  KPIReport  = require("../models/KPIReport");
const  KPIFeedback  = require("../models/KPIFeedback");
const User = require('../models/User');
const calculateKpiScore = require('../utils/scoreKpi');
const getLeaderboard = require('../utils/leaderboard');
const Department = require('../models/Department');
const { Op } = require('sequelize');


exports.createTemplate = async (req, res) => {
  try {
    const userId = req.user.id;
    const user = await User.findByPk(userId, {
      include: ['role', 'department']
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

    const userId = req.user.id;
    const user = await User.findByPk(userId, {
      include: ['role', 'department']
    });

    // Build filter conditions
    const whereConditions = {};

    if (search) {
      whereConditions[Op.or] = [
        { title: { [Op.iLike]: `%${search}%` } },
        { description: { [Op.iLike]: `%${search}%` } },
      ];
    }

    if (metricType) {
      whereConditions.metricType = metricType;
    }

    // Filter by department
    if (user.department?.name !== 'Executive' && user.role?.name === 'HOD') {
      whereConditions.departmentId = user.department.id;
    } else if (departmentId) {
      whereConditions.departmentId = departmentId;
    }

    // Query KpiTemplates with pagination and filtering
    const { count, rows } = await KPITemplate.findAndCountAll({
      where: whereConditions,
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

exports.getDashboardSummary = async (req, res) => {
  try {
    const { role, departmentId, id: userId } = req.user;
    const { page = 1, limit = 10, search = '' } = req.query;
    const offset = (page - 1) * limit;

    const user = await User.findByPk(userId, {
      include: ['role', 'department']
    });

    const roleName = user?.role?.name?.toLowerCase() || '';
    const departmentName = user?.department?.name?.toLowerCase() || '';

    const isExecutive = roleName === 'executive';
    const isHOD = roleName === 'hod';

    const userWhere = {
      ...(isExecutive ? {} : { departmentId })
    };

    if (search) {
      userWhere[Op.or] = [
        { firstName: { [Op.iLike]: `%${search}%` } },
        { surname: { [Op.iLike]: `%${search}%` } }
      ];
    }

    const users = await User.findAll({
      where: userWhere,
      include: [
        { model: Department, attributes: ['name'], as: 'department' },
        { model: KPIAssignment, include: [
          {
            model: KPIReport,
            required: false,
            attributes: ['actualValue', 'createdAt'],
            order: [['createdAt', 'DESC']]
          }
        ] }
      ],
      order: [['departmentId', 'ASC']],
      offset,
      limit: parseInt(limit)
    });

    let totalMembers = 0,
        totalCompleted = 0,
        totalAssigned = 0,
        totalPerformance = 0,
        exceedsCount = 0,
        meetsCount = 0,
        needsCount = 0;

    const teamSummary = users.map(user => {
      const avatar = `${user.firstName[0]}${user.surname[0]}`.toUpperCase();
      const kpis = user.KPIAssignments || [];

      let completed = 0;
      let actualTotal = 0;
      let targetTotal = 0;
      let lastReview = null;
      let perfRating = '';

      kpis.forEach(kpi => {
        const reports = kpi.KPIReports || [];
        const latestReport = reports.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))[0];
        if (latestReport) {
          lastReview = lastReview ? Math.max(lastReview, new Date(latestReport.createdAt)) : new Date(latestReport.createdAt);
        }

        let exceeded = 0, met = 0, needs = 0;

        reports.forEach(report => {
          if (report.actualValue > kpi.targetValue) exceeded++;
          else if (report.actualValue === kpi.targetValue) met++;
          else needs++;

          actualTotal += report.actualValue;
          targetTotal += kpi.targetValue;
        });

        if (reports.length) completed++;

        exceedsCount += exceeded;
        meetsCount += met;
        needsCount += needs;
      });

      totalAssigned += kpis.length;
      totalCompleted += completed;
      totalMembers++;

      let percentCompleted = kpis.length ? (completed / kpis.length) * 100 : 0;
      let performanceTag = 'Needs Improvement';
      if (actualTotal > targetTotal) performanceTag = 'Exceeds Expectations';
      else if (actualTotal === targetTotal) performanceTag = 'Meets Expectations';

      totalPerformance += (actualTotal / (targetTotal || 1)) * 5; // crude performance to 5 star scale

      return {
        name: `${user.firstName} ${user.surname}`,
        department: user.department.name,
        avatar,
        performance: performanceTag,
        kpis: Math.round(percentCompleted),
        lastReview,
        color: performanceTag === 'Exceeds Expectations' ? 'success'
              : performanceTag === 'Meets Expectations' ? 'info' : 'warning'
      };
    });

    const completionRate = totalAssigned ? (totalCompleted / totalAssigned) * 100 : 0;
    const averagePerformance = totalMembers ? totalPerformance / totalMembers : 0;

    res.json({
      dashboard: {
        completionRate: Math.round(completionRate),
        averagePerformance: Number(averagePerformance.toFixed(1)),
        totalMembers,
        exceedsCount,
        meetsCount,
        needsCount
      },
      team: teamSummary
    });
  } catch (error) {
    console.error('Dashboard summary error:', error);
    res.status(500).json({ message: 'Something went wrong' });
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