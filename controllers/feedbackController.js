const axios = require('axios');
const KPIReport = require('../models/KPIReport');
const KPITemplate = require('../models/KPITemplate');
const KPIFeedback = require('../models/KPIFeedback');
const { recommendResources } = require('../utils/recommendResources');
const RecommendedResource = require('../models/RecommendedResource');
const getAIRecommendations = require('../utils/recommendation');

// Generate system feedback using local LLM (Ollama)
async function generateSystemFeedback({ actual, target, kpiDescription }) {
  const prompt = `The employee was assigned a KPI with a target of ${target} and achieved ${actual}. The KPI is described as: "${kpiDescription}". Provide brief, constructive feedback.`;

  try {
    const response = await axios.post('http://localhost:11434/api/generate', {
      model: 'mistral',
      prompt,
      stream: false,
    });

    return response.data.response.trim();
  } catch (err) {
    console.error('LLM Feedback Error:', err.message);
    return 'Unable to generate feedback at this time.';
  }
}

// POST KPI Feedback (with auto AI feedback)
exports.createFeedback = async (req, res) => {
  const { reportId, managerComment, recommendation } = req.body;

  try {
    const report = await KPIReport.findByPk(reportId, {
      include: [KPITemplate],
    });

    if (!report) {
      return res.status(404).json({ error: 'KPI Report not found' });
    }

    const { actualValue, kpiTemplateId } = report;
    const template = await KPITemplate.findByPk(kpiTemplateId);

    const systemFeedback = await generateSystemFeedback({
      actual: actualValue,
      target: report.targetValue || 0,
      kpiDescription: template.description || template.title,
    });

    const feedback = await KPIFeedback.create({
      reportId,
      systemFeedback,
      managerComment,
      recommendation,
    });

    res.status(201).json(feedback);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
};

exports.getRecommendedResources = async (req, res) => {
  const { feedbackId } = req.params;

  try {
    const feedback = await KPIFeedback.findByPk(feedbackId);

    if (!feedback || !feedback.systemFeedback) {
      return res.status(404).json({ error: 'Feedback not found or empty' });
    }

    const allResources = await RecommendedResource.findAll();
    const suggestions = await recommendResources(feedback.systemFeedback, allResources);

    res.status(200).json(suggestions);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Recommendation failed' });
  }
};

exports.giveFeedback = async (req, res) => {
  try {
    const { reportId, systemFeedback, managerComment, recommendation } = req.body;

    const report = await KPIReport.findByPk(reportId);
    if (!report) return res.status(404).json({ success: false, message: 'Report not found' });

    const feedback = await KPIFeedback.create({
      reportId,
      systemFeedback,
      managerComment,
      recommendation,
    });

    // AI Recommendation trigger
    const aiSuggestions = await getAIRecommendations({
      feedback,
      kpiTemplateId: report.kpiTemplateId,
      departmentId: req.user.departmentId,
      roleId: req.user.roleId,
    });

    res.json({
      success: true,
      message: 'Feedback submitted',
      data: feedback,
      aiRecommendations: aiSuggestions,
    });
  } catch (error) {
    console.error('Feedback error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};
