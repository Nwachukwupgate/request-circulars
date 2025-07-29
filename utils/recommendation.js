const RecommendedResource = require('../models/RecommendedResource');

// Simple keyword matcher
const keywordMatch = (text, keywords) => {
  const lowerText = text.toLowerCase();
  return keywords.some((k) => lowerText.includes(k));
};

async function getAIRecommendations({ feedback, kpiTemplateId, departmentId, roleId }) {
  const text = feedback.systemFeedback + ' ' + feedback.managerComment + ' ' + feedback.recommendation;

  const allResources = await RecommendedResource.findAll();

  // Filter resources based on:
  // - Text matching
  // - KPI relevance
  // - Department/Role relevance
  const matches = allResources.filter((res) => {
    const textMatch = keywordMatch(text, res.title.split(' ')) || keywordMatch(text, res.description?.split(' ') || []);
    const isRelevantKPI = !res.suggestedForKpiId || res.suggestedForKpiId == kpiTemplateId;
    const isRelevantDept = !res.suggestedForDepartmentId || res.suggestedForDepartmentId == departmentId;
    const isRelevantRole = !res.suggestedForRoleId || res.suggestedForRoleId == roleId;

    return textMatch && isRelevantKPI && isRelevantDept && isRelevantRole;
  });

  return matches.slice(0, 5); // limit to top 5
}

module.exports = getAIRecommendations;
