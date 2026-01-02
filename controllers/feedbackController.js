const { KPIAssignment, KPITemplate, KPIReport, KPIFeedback, User, AIInsight, RecommendedResource, Department, Role, Notification } = require('../models');
const ollamaService = require('../services/OllamaService')
const { Op } = require('sequelize');
const InsightService = require('../services/insightService')


async function getKpiContext(kpiAssignmentId, userId) {
  const reports = await KPIReport.findAll({
    where: { kpiAssignmentId },
    order: [['reportDate', 'DESC']],
    limit: 10
  });

  const feedbacks = await KPIFeedback.findAll({
    where: { reportId: { [Op.in]: reports.map(r => r.id) } }
  });

  const kpiAssignment = await KPIAssignment.findOne({
    where: { id: kpiAssignmentId, staffId: userId },
    include: [
      {
        model: KPITemplate,
        include: [{ model: User, as: 'creator', attributes: ['firstName', 'surname'] }]
      },
      { model: User, as: 'staff', attributes: ['firstName', 'surname', 'email'] }
    ]
  });

  const userProfile = await User.findByPk(userId, {
    include: [
      { model: Department, as: 'department', attributes: ['name'] },
      { model: Role, as: 'role', attributes: ['name'] }
    ]
  });

  return { kpiAssignment, reports, feedbacks, userProfile, kpiData: {
      assignment: kpiAssignment,
      template: kpiAssignment?.KPITemplate,
      reports,
      feedbacks,
      currentValue: reports.length > 0 
        ? reports.reduce((total, r) => total + (r.actualValue || 0), 0) 
        : 0,
      targetValue: kpiAssignment?.targetValue,
      dueDate: kpiAssignment?.dueDate
    }
  };
}

async function processInsights(kpiData, userProfile, userId, kpiAssignmentId, feedbacks) {
  const performanceAnalysis = await ollamaService.analyzeKPIPerformance(kpiData);
  const resourceRecommendations = await ollamaService.generateResourceRecommendations(kpiData, {
    department: userProfile.department?.name,
    role: userProfile.role?.name
  });
  const improvementSuggestions = await ollamaService.generateImprovementSuggestions(kpiData, feedbacks);

  // Save AI Insight
  await AIInsight.create({
    kpiAssignmentId,
    staffId: userId,
    insightType: 'performance_analysis',
    predictionData: {
      completionProbability: performanceAnalysis?.completionProbability,
      predictedCompletion: performanceAnalysis?.predictedCompletion,
      riskLevel: performanceAnalysis?.riskLevel
    },
    analysisResult: performanceAnalysis?.analysis,
    recommendations: resourceRecommendations,
    confidenceScore: performanceAnalysis?.confidenceScore,
    riskLevel: performanceAnalysis?.riskLevel,
    actionItems: improvementSuggestions
  });

  // Save recommended resources
  if (Array.isArray(resourceRecommendations)) {
    await Promise.all(
      resourceRecommendations.map(resource =>
        RecommendedResource.create({
          title: resource.title,
          description: resource.description,
          url: resource.url || '#',
          type: resource.type,
          category: resource.category,
          estimatedDuration: resource.estimatedDuration,
          priority: resource.priority,
          tags: resource.tags,
          suggestedForKpiId: kpiData.assignment.kpiTemplateId,
          suggestedForUserId: userId,
          aiGenerated: true,
          systemRecommended: true
        })
      )
    );
  }
}

// Generate AI insights for a KPI assignment
// exports.generateKPIInsights = async (req, res) => {
//   try {
//     const { userId, kpiAssignmentId } = req.params;
//     // const userId = req.user.id;
//     console.log('Generating insights for KPI assignment:', kpiAssignmentId, 'User ID:', userId);

//     // Fetch comprehensive KPI data
//     const kpiAssignment = await KPIAssignment.findOne({
//       where: { id: kpiAssignmentId, staffId: userId },
//       include: [
//         {
//           model: KPITemplate,
//           include: [{ model: User, as: 'creator', attributes: ['firstName', 'surname'] }]
//         },
//         { model: User, as: 'staff', attributes: ['firstName', 'surname', 'email'] }
//       ]
//     });

//     if (!kpiAssignment) {
//       return res.status(404).json({ message: 'KPI assignment not found' });
//     }

//     // Get reports and feedback
//     const reports = await KPIReport.findAll({
//       where: { kpiAssignmentId },
//       order: [['reportDate', 'DESC']],
//       limit: 10
//     });

//     const feedbacks = await KPIFeedback.findAll({
//       where: { reportId: { [Op.in]: reports.map(r => r.id) } }
//     });

//     // Get user profile for better recommendations
//     const userProfile = await User.findByPk(userId, {
//       include: [
//         { model: Department, as: 'department', attributes: ['name'] },
//         { model: Role, as: 'role', attributes: ['name'] }
//       ]
//     });

//     // Prepare data for AI analysis
//     const kpiData = {
//       assignment: kpiAssignment,
//       template: kpiAssignment.KPITemplate,
//       reports,
//       feedbacks,
//       currentValue: reports.length > 0 ? reports[0].actualValue : 0,
//       targetValue: kpiAssignment.targetValue,
//       dueDate: kpiAssignment.dueDate
//     };

//     // Generate AI insights
//     const performanceAnalysis = await ollamaService.analyzeKPIPerformance(kpiData);
//     const resourceRecommendations = await ollamaService.generateResourceRecommendations(
//       kpiData, 
//       {
//         department: userProfile.department?.name,
//         role: userProfile.Role?.name
//       }
//     );
//     const improvementSuggestions = await ollamaService.generateImprovementSuggestions(kpiData, feedbacks);

//     // Save insights to database
//     const insight = await AIInsight.create({
//       kpiAssignmentId,
//       staffId: userId,
//       insightType: 'performance_analysis',
//       predictionData: {
//         completionProbability: performanceAnalysis?.completionProbability,
//         predictedCompletion: performanceAnalysis?.predictedCompletion,
//         riskLevel: performanceAnalysis?.riskLevel
//       },
//       analysisResult: performanceAnalysis?.analysis,
//       recommendations: resourceRecommendations,
//       confidenceScore: performanceAnalysis?.confidenceScore,
//       riskLevel: performanceAnalysis?.riskLevel,
//       actionItems: improvementSuggestions
//     });

//     // Save recommended resources
//     if (resourceRecommendations && Array.isArray(resourceRecommendations)) {
//       for (const resource of resourceRecommendations) {
//         await RecommendedResource.create({
//           title: resource.title,
//           description: resource.description,
//           url: resource.url || '#',
//           type: resource.type,
//           category: resource.category,
//           estimatedDuration: resource.estimatedDuration,
//           priority: resource.priority,
//           tags: resource.tags,
//           suggestedForKpiId: kpiAssignment.kpiTemplateId,
//           suggestedForUserId: userId,
//           aiGenerated: true,
//           systemRecommended: true
//         });
//       }
//     }

//     res.json({
//       insights: insight,
//       performanceAnalysis,
//       resourceRecommendations,
//       improvementSuggestions,
//       message: 'AI insights generated successfully'
//     });

//   } catch (error) {
//     console.error('Error generating KPI insights:', error);
//     res.status(500).json({ message: 'Failed to generate insights', error: error.message });
//   }
// };

exports.generateKPIInsights = async (req, res) => {
  try {
    const { userId, kpiAssignmentId } = req.params;

    const result = await InsightService.generateInsights({ userId, kpiAssignmentId });

    if (result.notFound) return res.status(404).json({ message: result.message });

    return res.json(result);
  } catch (error) {
    console.error("Error generating KPI insights:", error);
    res.status(500).json({ message: "Failed to generate insights", error: error.message });
  }
};

exports.generateMyKPIInsights = async (req, res) => {
  try {
    const { kpiAssignmentId } = req.params;
    const userId = req.user.id;

    const result = await InsightService.generateInsights({ userId, kpiAssignmentId });

    if (result.notFound) return res.status(404).json({ message: result.message });

    return res.json(result);
  } catch (error) {
    console.error("Error generating KPI insights:", error);
    res.status(500).json({ message: "Failed to generate insights", error: error.message });
  }
};


// Get daily reminder for user
exports.getDailyReminder = async (req, res) => {
  try {
    const userId = req.user.id;

    // Get active KPI assignments
    const activeKPIs = await KPIAssignment.findAll({
      where: { 
        staffId: userId, 
        status: { [Op.in]: ['pending', 'in_progress'] }
      },
      include: [{ model: KPITemplate }],
      order: [['dueDate', 'ASC']]
    });

    if (activeKPIs.length === 0) {
      return res.json({ 
        reminder: "Great job! You're all caught up with your KPIs. Keep up the excellent work!",
        kpis: []
      });
    }

    // Focus on the most urgent KPI
    const urgentKPI = activeKPIs[0];
    
    // Get latest insight
    const latestInsight = await AIInsight.findOne({
      where: { kpiAssignmentId: urgentKPI.id },
      order: [['createdAt', 'DESC']]
    });

    // Get recent reports
    const reports = await KPIReport.findAll({
      where: { kpiAssignmentId: urgentKPI.id },
      order: [['reportDate', 'DESC']],
      limit: 3
    });

    // Calculate total value from all reports (cumulative progress)
    const totalValue = reports.reduce((sum, r) => sum + (r.actualValue || 0), 0);
    const currentValue = reports.length > 0 ? reports[0].actualValue : 0;
    
    // Progress: use totalValue vs targetValue
    let progress = 0;
    if (urgentKPI.targetValue > 0) {
      progress = (totalValue / urgentKPI.targetValue) * 100;
      progress = Math.min(100, Math.round(progress * 100) / 100);
    }

    const kpiData = {
      assignment: urgentKPI,
      template: urgentKPI.KPITemplate,
      currentValue,
      totalValue,
      targetValue: urgentKPI.targetValue,
      dueDate: urgentKPI.dueDate
    };

    const reminder = await ollamaService.generateDailyReminder(kpiData, latestInsight);

    res.json({
      reminder,
      urgentKPI: {
        id: urgentKPI.id,
        title: urgentKPI.KPITemplate.title,
        progress,
        currentValue,
        totalValue,
        targetValue: urgentKPI.targetValue,
        daysUntilDue: Math.ceil((new Date(urgentKPI.dueDate) - new Date()) / (1000 * 60 * 60 * 24)),
        riskLevel: latestInsight?.riskLevel || 'medium'
      },
      totalActiveKPIs: activeKPIs.length
    });

  } catch (error) {
    console.error('Error generating daily reminder:', error);
    res.status(500).json({ message: 'Failed to generate reminder', error: error.message });
  }
};

// Get personalized recommendations for user
exports.getPersonalizedRecommendations = async (req, res) => {
  try {
    const userId = req.user.id;
    const { kpiAssignmentId, limit = 10 } = req.query;

    let whereClause = {
      [Op.or]: [
        { suggestedForUserId: userId },
        { systemRecommended: true }
      ],
      isActive: true
    };

    if (kpiAssignmentId) {
      const kpiAssignment = await KPIAssignment.findByPk(kpiAssignmentId);
      if (kpiAssignment) {
        whereClause[Op.or].push({ suggestedForKpiId: kpiAssignment.kpiTemplateId });
      }
    }

    const recommendations = await RecommendedResource.findAll({
      where: whereClause,
      order: [
        ['priority', 'DESC'],
        ['aiGenerated', 'DESC'],
        ['createdAt', 'DESC']
      ],
      limit: parseInt(limit)
    });

    res.json({
      recommendations,
      count: recommendations.length
    });

  } catch (error) {
    console.error('Error fetching recommendations:', error);
    res.status(500).json({ message: 'Failed to fetch recommendations', error: error.message });
  }
};

// Get predictive analysis for KPI completion
exports.getPredictiveAnalysis = async (req, res) => {
  try {
    const { kpiAssignmentId } = req.params;
    const userId = req.user.id;

    // Get KPI data
    const kpiAssignment = await KPIAssignment.findOne({
      where: { id: kpiAssignmentId, staffId: userId },
      include: [{ model: KPITemplate }]
    });

    if (!kpiAssignment) {
      return res.status(404).json({ message: 'KPI assignment not found' });
    }

    // Get historical reports
    const reports = await KPIReport.findAll({
      where: { kpiAssignmentId },
      order: [['reportDate', 'ASC']]
    });

    if (reports.length < 2) {
      return res.json({
        message: 'Insufficient data for prediction. Need at least 2 reports.',
        canPredict: false
      });
    }

    // Calculate total value from all reports (cumulative)
    const totalValue = reports.reduce((sum, r) => sum + (r.actualValue || 0), 0);
    const currentValue = reports[reports.length - 1].actualValue;
    const progressData = reports.map((report, index) => ({
      period: index + 1,
      value: report.actualValue,
      date: report.reportDate
    }));

    // Simple linear regression for trend
    const n = progressData.length;
    const sumX = progressData.reduce((sum, point) => sum + point.period, 0);
    const sumY = progressData.reduce((sum, point) => sum + point.value, 0);
    const sumXY = progressData.reduce((sum, point) => sum + (point.period * point.value), 0);
    const sumXX = progressData.reduce((sum, point) => sum + (point.period * point.period), 0);

    const slope = (n * sumXY - sumX * sumY) / (n * sumXX - sumX * sumX);
    const intercept = (sumY - slope * sumX) / n;

    // Predict future values
    const daysUntilDue = Math.ceil((new Date(kpiAssignment.dueDate) - new Date()) / (1000 * 60 * 60 * 24));
    const periodsUntilDue = Math.ceil(daysUntilDue / 30); // Assuming monthly reporting
    const predictedValue = slope * (n + periodsUntilDue) + intercept;

    const completionProbability = Math.min(100, Math.max(0, (predictedValue / kpiAssignment.targetValue) * 100));

    // Risk assessment
    let riskLevel = 'low';
    if (completionProbability < 50) riskLevel = 'critical';
    else if (completionProbability < 70) riskLevel = 'high';
    else if (completionProbability < 85) riskLevel = 'medium';

    // Current progress using totalValue (cumulative) vs targetValue
    let currentProgress = 0;
    if (kpiAssignment.targetValue > 0) {
      currentProgress = (totalValue / kpiAssignment.targetValue) * 100;
      currentProgress = Math.min(100, Math.round(currentProgress * 100) / 100);
    }

    const analysis = {
      canPredict: true,
      currentProgress,
      totalValue,
      currentValue,
      targetValue: kpiAssignment.targetValue,
      predictedFinalValue: predictedValue,
      completionProbability,
      riskLevel,
      trend: slope > 0 ? 'improving' : slope < 0 ? 'declining' : 'stable',
      averageProgressRate: slope,
      daysUntilDue,
      recommendedActions: generateRecommendedActions(completionProbability, riskLevel, daysUntilDue),
      progressData
    };

    res.json(analysis);

  } catch (error) {
    console.error('Error generating predictive analysis:', error);
    res.status(500).json({ message: 'Failed to generate prediction', error: error.message });
  }
};

// Track resource usage
exports.trackResourceUsage = async (req, res) => {
  try {
    const { resourceId } = req.params;
    const { rating, feedback } = req.body;

    const resource = await RecommendedResource.findByPk(resourceId);
    if (!resource) {
      return res.status(404).json({ message: 'Resource not found' });
    }

    // Update usage count
    await resource.increment('usageCount');

    // Update rating if provided
    if (rating) {
      const currentRating = resource.avgRating || 0;
      const currentCount = resource.usageCount;
      const newAvgRating = ((currentRating * (currentCount - 1)) + rating) / currentCount;
      
      await resource.update({ avgRating: newAvgRating });
    }

    res.json({ message: 'Usage tracked successfully' });

  } catch (error) {
    console.error('Error tracking resource usage:', error);
    res.status(500).json({ message: 'Failed to track usage', error: error.message });
  }
};

function generateRecommendedActions(probability, riskLevel, daysUntilDue) {
  const actions = [];

  if (riskLevel === 'critical') {
    actions.push(
      'Immediate intervention required - schedule urgent meeting with manager',
      'Reallocate resources and prioritize this KPI',
      'Consider adjusting timeline or targets if feasible'
    );
  } else if (riskLevel === 'high') {
    actions.push(
      'Increase reporting frequency to weekly',
      'Seek additional support or resources',
      'Review and optimize current processes'
    );
  } else if (riskLevel === 'medium') {
    actions.push(
      'Monitor progress closely',
      'Identify potential bottlenecks early',
      'Consider skill development opportunities'
    );
  } else {
    actions.push(
      'Maintain current pace',
      'Share successful strategies with team',
      'Look for optimization opportunities'
    );
  }

  if (daysUntilDue < 14) {
    actions.push('Focus on high-impact activities only');
  }

  return actions;
}

// Get Growth Library resources for user (based on department, KPIs, and general recommendations)
exports.getGrowthLibraryResources = async (req, res) => {
  try {
    const userId = req.user.id;
    const { search = '', type = 'all', category = '', limit = 20 } = req.query;

    // Get user's profile with department
    const user = await User.findByPk(userId, {
      include: [
        { model: Department, as: 'department', attributes: ['id', 'name'] },
        { model: Role, as: 'role', attributes: ['id', 'name'] }
      ]
    });

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    // Get user's active KPI assignments (pending and in_progress are the active statuses)
    const kpiAssignments = await KPIAssignment.findAll({
      where: { 
        staffId: userId,
        status: { [Op.in]: ['pending', 'in_progress'] }
      },
      include: [
        { model: KPITemplate, attributes: ['id', 'title', 'description'] },
        { 
          model: KPIReport, 
          as: 'KPIReports',
          attributes: ['actualValue'],
          order: [['reportDate', 'DESC']],
          limit: 1
        }
      ]
    });

    // Calculate user's overall performance
    let totalProgress = 0;
    let kpiCount = kpiAssignments.length;
    const kpiTemplateIds = [];

    kpiAssignments.forEach(assignment => {
      const totalValue = assignment.KPIReports?.reduce((sum, r) => sum + (r.actualValue || 0), 0) || 0;
      const progress = assignment.targetValue > 0 ? (totalValue / assignment.targetValue) * 100 : 0;
      totalProgress += Math.min(100, progress);
      kpiTemplateIds.push(assignment.kpiTemplateId);
    });

    const avgProgress = kpiCount > 0 ? totalProgress / kpiCount : 0;

    // Build query for resources
    let whereClause = {
      isActive: true
    };

    // Filter by type if specified
    if (type && type !== 'all') {
      whereClause.type = type;
    }

    // Search filter
    if (search) {
      whereClause[Op.or] = [
        { title: { [Op.iLike]: `%${search}%` } },
        { description: { [Op.iLike]: `%${search}%` } },
        { category: { [Op.iLike]: `%${search}%` } }
      ];
    }

    // Category filter
    if (category) {
      whereClause.category = { [Op.iLike]: `%${category}%` };
    }

    // Get all matching resources
    const allResources = await RecommendedResource.findAll({
      where: whereClause,
      order: [
        ['priority', 'DESC'],
        ['aiGenerated', 'DESC'],
        ['avgRating', 'DESC'],
        ['createdAt', 'DESC']
      ],
      limit: parseInt(limit) * 2 // Get more to categorize
    });

    // Categorize resources
    const personalizedResources = allResources.filter(r => 
      r.suggestedForUserId === userId ||
      (r.suggestedForDepartmentId && r.suggestedForDepartmentId === user.department?.id) ||
      (r.suggestedForRoleId && r.suggestedForRoleId === user.role?.id) ||
      (r.suggestedForKpiId && kpiTemplateIds.includes(r.suggestedForKpiId))
    );

    const generalResources = allResources.filter(r => 
      r.systemRecommended || 
      (!r.suggestedForUserId && !r.suggestedForDepartmentId && !r.suggestedForRoleId && !r.suggestedForKpiId)
    );

    // Determine recommended status based on relevance
    const formatResource = (resource, isRecommended = false) => ({
      id: resource.id,
      title: resource.title,
      description: resource.description,
      url: resource.url,
      type: resource.type,
      category: resource.category || 'General',
      difficulty: resource.difficulty,
      estimatedDuration: resource.estimatedDuration || 'Varies',
      priority: resource.priority,
      tags: resource.tags || [],
      rating: resource.avgRating || 0,
      usageCount: resource.usageCount || 0,
      aiGenerated: resource.aiGenerated,
      recommended: isRecommended,
      createdAt: resource.createdAt
    });

    // Format response
    const recommended = personalizedResources.slice(0, Math.ceil(parseInt(limit) / 2)).map(r => formatResource(r, true));
    const general = generalResources.slice(0, Math.floor(parseInt(limit) / 2)).map(r => formatResource(r, false));

    // Get unique categories for filtering
    const categories = [...new Set(allResources.map(r => r.category).filter(Boolean))];

    res.json({
      user: {
        id: user.id,
        name: `${user.firstName} ${user.surname}`,
        department: user.department?.name || 'General',
        role: user.role?.name || 'Staff',
        activeKPIs: kpiCount,
        averageProgress: Math.round(avgProgress)
      },
      resources: {
        recommended,
        general
      },
      categories,
      totalCount: allResources.length,
      filters: {
        search,
        type,
        category
      }
    });

  } catch (error) {
    console.error('Error fetching growth library resources:', error);
    res.status(500).json({ message: 'Failed to fetch resources', error: error.message });
  }
};

exports.createKpiFeedback = async (req, res) => {
  try {
    const { reportId, managerComment, kpiAssignmentId, recommendation, userId } = req.body;

    const report = await KPIReport.findByPk(reportId, {
      include: [{ model: KPIAssignment, as: 'kpiAssignment', include: [KPITemplate] }]
    });

    if (!report) {
      return res.status(404).json({ message: 'Report not found.' });
    }

    const template = report.kpiAssignment.KPITemplate;
    const prompt = `A staff member was assigned the KPI: "${template.title}" with a target of ${report.kpiAssignment.targetValue}. They achieved ${report.actualValue}. Provide helpful and constructive feedback.`;

    const systemFeedback = await generateAIResponse(prompt);

    const newFeedback = await KPIFeedback.create({
      reportId: report.id,
      systemFeedback,
      managerComment,
      recommendation
    });

    const { kpiAssignment, reports, feedbacks, userProfile, kpiData } =
      await getKpiContext(kpiAssignmentId, userId);

    await processInsights(kpiData, userProfile, userId, kpiAssignmentId, feedbacks);

    res.status(201).json(newFeedback);
  } catch (error) {
    console.error('Error creating KPI feedback:', error);
    res.status(500).json({ message: 'Failed to create feedback', error: error.message });
  }
};

exports.createKpiReport = async (req, res) => {
  try {
    const { kpiAssignmentId, actualValue, period, notes } = req.body;
    const userId = req.user.id;

    // Validate ownership
    const kpiAssigned = await KPIAssignment.findOne({ where: { id: kpiAssignmentId, staffId: userId } });
    if (!kpiAssigned) {
      return res.status(403).json({ message: 'You do not have permission to create a report for this KPI assignment.' });
    }

    const newReport = await KPIReport.create({
      staffId: userId,
      kpiTemplateId: kpiAssigned.kpiTemplateId,
      kpiAssignmentId,
      actualValue,
      period,
      notes
    });

    const { reports, feedbacks, userProfile, kpiData } = await getKpiContext(kpiAssignmentId, userId);

    await processInsights(kpiData, userProfile, userId, kpiAssignmentId, feedbacks);

    res.status(201).json(newReport);
  } catch (error) {
    console.error('Error creating KPI report:', error);
    res.status(500).json({ message: 'Failed to create report', error: error.message });
  }
};

// Manager submits remark/feedback for a staff's KPI
exports.submitManagerRemark = async (req, res) => {
  try {
    const { kpiAssignmentId } = req.params;
    const { comment, recommendation, rating } = req.body;
    const managerId = req.user.id;

    // Verify the manager is the one who assigned this KPI
    const assignment = await KPIAssignment.findOne({
      where: { id: kpiAssignmentId },
      include: [
        { model: KPITemplate },
        { model: User, as: 'staff', attributes: ['id', 'firstName', 'surname', 'email'] }
      ]
    });

    if (!assignment) {
      return res.status(404).json({ message: 'KPI assignment not found' });
    }

    // Get the latest report to attach feedback to
    const latestReport = await KPIReport.findOne({
      where: { kpiAssignmentId },
      order: [['reportDate', 'DESC']]
    });

    // Create manager feedback
    const feedback = await KPIFeedback.create({
      reportId: latestReport?.id || null,
      managerComment: comment,
      recommendation: recommendation,
      systemFeedback: null // Will be filled by AI later
    });

    // Get manager info
    const manager = await User.findByPk(managerId, {
      attributes: ['id', 'firstName', 'surname']
    });

    // Create notification for the staff member
    await Notification.create({
      userId: assignment.staffId,
      type: 'kpi_feedback_received',
      title: 'Manager Feedback Received',
      message: `${manager.firstName} ${manager.surname} provided feedback on your KPI: "${assignment.KPITemplate.title}".`,
      referenceId: kpiAssignmentId,
      referenceType: 'kpi_assignment',
      priority: 'normal',
      actionUrl: `/kpi/feedback/${kpiAssignmentId}`,
      metadata: {
        managerName: `${manager.firstName} ${manager.surname}`,
        kpiTitle: assignment.KPITemplate.title,
        comment: comment?.substring(0, 100)
      }
    });

    res.status(201).json({
      message: 'Remark submitted successfully',
      data: {
        id: feedback.id,
        managerComment: feedback.managerComment,
        recommendation: feedback.recommendation,
        managerName: `${manager.firstName} ${manager.surname}`,
        kpiTitle: assignment.KPITemplate.title,
        staffName: `${assignment.staff.firstName} ${assignment.staff.surname}`,
        createdAt: feedback.createdAt
      }
    });
  } catch (error) {
    console.error('Error submitting manager remark:', error);
    res.status(500).json({ message: 'Failed to submit remark', error: error.message });
  }
};

// Get all feedback for a KPI assignment (manager comments, staff requests, AI analysis)
exports.getKpiFeedbackHistory = async (req, res) => {
  try {
    const { kpiAssignmentId } = req.params;

    const assignment = await KPIAssignment.findOne({
      where: { id: kpiAssignmentId },
      include: [
        { model: KPITemplate },
        { model: User, as: 'staff', attributes: ['id', 'firstName', 'surname', 'email'] }
      ]
    });

    if (!assignment) {
      return res.status(404).json({ message: 'KPI assignment not found' });
    }

    // Get all reports for this assignment
    const reports = await KPIReport.findAll({
      where: { kpiAssignmentId },
      order: [['reportDate', 'DESC']],
      include: [
        {
          model: KPIFeedback,
          attributes: ['id', 'managerComment', 'recommendation', 'systemFeedback', 'createdAt']
        }
      ]
    });

    // Get AI insights for this assignment
    const aiInsights = await AIInsight.findAll({
      where: { kpiAssignmentId },
      order: [['createdAt', 'DESC']],
      limit: 5
    });

    // Get manager info
    const manager = await User.findByPk(assignment.assignedBy, {
      attributes: ['id', 'firstName', 'surname']
    });

    // Compile all feedback
    const managerFeedback = [];
    const staffRequests = [];

    reports.forEach(report => {
      if (report.KPIFeedback) {
        const fb = report.KPIFeedback;
        if (fb.managerComment) {
          managerFeedback.push({
            id: fb.id,
            comment: fb.managerComment,
            recommendation: fb.recommendation,
            reportDate: report.reportDate,
            reportValue: report.actualValue,
            createdAt: fb.createdAt
          });
        }
        // Check if this is a feedback request from staff
        if (fb.recommendation && fb.recommendation.startsWith('[FEEDBACK REQUEST]')) {
          staffRequests.push({
            id: fb.id,
            message: fb.recommendation.replace('[FEEDBACK REQUEST] ', ''),
            reportDate: report.reportDate,
            createdAt: fb.createdAt,
            status: fb.managerComment ? 'replied' : 'pending'
          });
        }
      }
    });

    // Generate AI system analysis based on insights
    const systemAnalysis = [];
    if (aiInsights.length > 0) {
      const latestInsight = aiInsights[0];
      
      if (latestInsight.analysisResult) {
        systemAnalysis.push({
          category: 'Performance Analysis',
          icon: 'trending-up',
          content: latestInsight.analysisResult
        });
      }
      
      if (latestInsight.actionItems && Array.isArray(latestInsight.actionItems)) {
        systemAnalysis.push({
          category: 'Improvement Areas',
          icon: 'target',
          content: latestInsight.actionItems.join('. ')
        });
      }

      if (latestInsight.riskLevel) {
        systemAnalysis.push({
          category: 'Risk Assessment',
          icon: 'alert',
          content: `Current risk level: ${latestInsight.riskLevel}. ${
            latestInsight.riskLevel === 'critical' ? 'Immediate attention required.' :
            latestInsight.riskLevel === 'high' ? 'Close monitoring recommended.' :
            latestInsight.riskLevel === 'medium' ? 'Continue current progress.' :
            'On track for completion.'
          }`
        });
      }
    }

    res.json({
      kpi: {
        id: assignment.id,
        title: assignment.KPITemplate.title,
        description: assignment.KPITemplate.description,
        targetValue: assignment.targetValue,
        staffName: `${assignment.staff.firstName} ${assignment.staff.surname}`
      },
      manager: manager ? {
        id: manager.id,
        name: `${manager.firstName} ${manager.surname}`
      } : null,
      managerFeedback,
      staffRequests,
      systemAnalysis,
      aiInsights: aiInsights.map(insight => ({
        id: insight.id,
        type: insight.insightType,
        riskLevel: insight.riskLevel,
        confidenceScore: insight.confidenceScore,
        analysis: insight.analysisResult,
        recommendations: insight.recommendations,
        actionItems: insight.actionItems,
        createdAt: insight.createdAt
      }))
    });
  } catch (error) {
    console.error('Error fetching feedback history:', error);
    res.status(500).json({ message: 'Failed to fetch feedback', error: error.message });
  }
};

// Reply to a staff's feedback request
exports.replyToFeedbackRequest = async (req, res) => {
  try {
    const { feedbackId } = req.params;
    const { reply, recommendation } = req.body;
    const managerId = req.user.id;

    const feedback = await KPIFeedback.findByPk(feedbackId, {
      include: [{
        model: KPIReport,
        as: 'report',
        include: [{
          model: KPIAssignment,
          as: 'kpiAssignment',
          include: [
            { model: KPITemplate },
            { model: User, as: 'staff', attributes: ['id', 'firstName', 'surname'] }
          ]
        }]
      }]
    });

    if (!feedback) {
      return res.status(404).json({ message: 'Feedback request not found' });
    }

    await feedback.update({
      managerComment: reply,
      recommendation: recommendation || feedback.recommendation
    });

    const manager = await User.findByPk(managerId, {
      attributes: ['id', 'firstName', 'surname']
    });

    // Create notification for the staff member if we have the association
    if (feedback.report?.kpiAssignment?.staffId) {
      await Notification.create({
        userId: feedback.report.kpiAssignment.staffId,
        type: 'feedback_reply',
        title: 'Feedback Reply Received',
        message: `${manager.firstName} ${manager.surname} replied to your feedback request on "${feedback.report.kpiAssignment.KPITemplate?.title || 'your KPI'}".`,
        referenceId: feedback.report.kpiAssignmentId,
        referenceType: 'kpi_assignment',
        priority: 'normal',
        actionUrl: `/kpi/feedback/${feedback.report.kpiAssignmentId}`,
        metadata: {
          managerName: `${manager.firstName} ${manager.surname}`,
          kpiTitle: feedback.report.kpiAssignment.KPITemplate?.title,
          reply: reply?.substring(0, 100)
        }
      });
    }

    res.json({
      message: 'Reply sent successfully',
      data: {
        id: feedback.id,
        reply: feedback.managerComment,
        recommendation: feedback.recommendation,
        managerName: `${manager.firstName} ${manager.surname}`,
        updatedAt: feedback.updatedAt
      }
    });
  } catch (error) {
    console.error('Error replying to feedback request:', error);
    res.status(500).json({ message: 'Failed to send reply', error: error.message });
  }
};

module.exports = {
  generateKPIInsights: exports.generateKPIInsights,
  getDailyReminder: exports.getDailyReminder,
  getPersonalizedRecommendations: exports.getPersonalizedRecommendations,
  getPredictiveAnalysis: exports.getPredictiveAnalysis,
  trackResourceUsage: exports.trackResourceUsage,
  createKpiFeedback: exports.createKpiFeedback,
  createKpiReport: exports.createKpiReport,
  generateMyKPIInsights: exports.generateMyKPIInsights,
  submitManagerRemark: exports.submitManagerRemark,
  getKpiFeedbackHistory: exports.getKpiFeedbackHistory,
  replyToFeedbackRequest: exports.replyToFeedbackRequest,
  getGrowthLibraryResources: exports.getGrowthLibraryResources
};