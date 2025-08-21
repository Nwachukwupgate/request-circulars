// services/insightService.js
const { Op } = require("sequelize");
const { KPIAssignment, KPITemplate, KPIReport, KPIFeedback, AIInsight, RecommendedResource, User, Department, Role } = require("../models");
const ollamaService = require("./OllamaService");

class InsightService {
  static async generateInsights({ userId, kpiAssignmentId }) {
    // ✅ Fetch KPI assignment
    const kpiAssignment = await KPIAssignment.findOne({
      where: { id: kpiAssignmentId, staffId: userId },
      include: [
        { model: KPITemplate, include: [{ model: User, as: "creator", attributes: ["firstName", "surname"] }] },
        { model: User, as: "staff", attributes: ["firstName", "surname", "email"] },
      ],
    });

    if (!kpiAssignment) {
      return { notFound: true, message: "KPI assignment not found" };
    }

    // ✅ Check if existing insight exists
    const existingInsight = await AIInsight.findOne({
        where: { kpiAssignmentId, staffId: userId },
        order: [["createdAt", "DESC"]],
        include: [
            {
            model: RecommendedResource,
            as: "recommendedResources",
            },
        ],
    });

    if (existingInsight) {
      return {
        existing: true,
        insights: existingInsight,
        performanceAnalysis: {
          completionProbability: existingInsight.predictionData?.completionProbability,
          predictedCompletion: existingInsight.predictionData?.predictedCompletion,
          riskLevel: existingInsight.riskLevel,
          analysis: existingInsight.analysisResult,
          confidenceScore: existingInsight.confidenceScore,
        },
        resourceRecommendations: existingInsight.recommendedResources || [],
        improvementSuggestions: existingInsight.actionItems || [],
        message: "AI insights fetched from existing records",
      };
    }

    // ✅ Gather fresh data
    const reports = await KPIReport.findAll({
      where: { kpiAssignmentId },
      order: [["reportDate", "DESC"]],
      limit: 10,
    });

    const feedbacks = await KPIFeedback.findAll({
      where: { reportId: { [Op.in]: reports.map((r) => r.id) } },
    });

    const userProfile = await User.findByPk(userId, {
      include: [
        { model: Department, as: "department", attributes: ["name"] },
        { model: Role, as: "role", attributes: ["name"] },
      ],
    });

    const kpiData = {
      assignment: kpiAssignment,
      template: kpiAssignment.KPITemplate,
      reports,
      feedbacks,
      currentValue: reports.length > 0 
        ? reports.reduce((total, r) => total + (r.actualValue || 0), 0) 
        : 0,
      targetValue: kpiAssignment.targetValue,
      dueDate: kpiAssignment.dueDate,
    };

    // ✅ Call Ollama for new insights
    const performanceAnalysis = await ollamaService.analyzeKPIPerformance(kpiData);
    const resourceRecommendations = await ollamaService.generateResourceRecommendations(kpiData, {
      department: userProfile.department?.name,
      role: userProfile.role?.name,
    });
    const improvementSuggestions = await ollamaService.generateImprovementSuggestions(kpiData, feedbacks);

    // ✅ Save new insight
    const newInsight = await AIInsight.create({
      kpiAssignmentId,
      staffId: userId,
      insightType: "performance_analysis",
      predictionData: {
        completionProbability: performanceAnalysis?.completionProbability,
        predictedCompletion: performanceAnalysis?.predictedCompletion,
        riskLevel: performanceAnalysis?.riskLevel,
      },
      analysisResult: performanceAnalysis?.analysis,
      recommendations: resourceRecommendations,
      confidenceScore: performanceAnalysis?.confidenceScore,
      riskLevel: performanceAnalysis?.riskLevel,
      actionItems: improvementSuggestions,
    });

    // ✅ Save recommended resources
    let savedResources = [];
    if (Array.isArray(resourceRecommendations)) {
      savedResources = await Promise.all(
        resourceRecommendations.map((resource) =>
          RecommendedResource.create({
            title: resource.title,
            description: resource.description,
            url: resource.url || "#",
            type: resource.type,
            category: resource.category,
            estimatedDuration: resource.estimatedDuration,
            priority: resource.priority,
            tags: resource.tags,
            suggestedForKpiId: kpiAssignment.kpiTemplateId,
            suggestedForUserId: userId,
            aiGenerated: true,
            systemRecommended: true,
          })
        )
      );
    }

    return {
      existing: false,
      insights: newInsight,
      performanceAnalysis,
      resourceRecommendations: savedResources,
      improvementSuggestions,
      message: "AI insights generated successfully",
    };
  }
}

module.exports = InsightService;
