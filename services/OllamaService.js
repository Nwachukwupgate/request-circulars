const axios = require('axios');

class OllamaService {
  constructor() {
    this.apiKey = process.env.GROQ_API_KEY;
    this.model = "llama-3.3-70b-versatile"; // You can change to mixtral-8x7b-32768 for faster responses
  }

  // async generateCompletion(prompt, options = {}) {
  //   try {
  //     const response = await axios.post(`${this.baseURL}/api/generate`, {
  //       model: this.model,
  //       prompt: prompt,
  //       stream: false,
  //       options: {
  //         temperature: options.temperature || 0.7,
  //         top_p: options.top_p || 0.9,
  //         top_k: options.top_k || 50,
  //         ...options
  //       }
  //     });

  //     return response.data.response;
  //   } catch (error) {
  //     console.error('Ollama API Error:', error.message);
  //     throw new Error('Failed to generate AI response');
  //   }
  // }

  async generateCompletion(prompt) {
    try {
      const res = await axios.post(
        "https://api.groq.com/openai/v1/chat/completions",
        {
          model: this.model,
          messages: [
            { role: "system", content: "You are a helpful AI assistant." },
            { role: "user", content: prompt }
          ]
        },
        {
          headers: {
            Authorization: `Bearer ${this.apiKey}`,
            "Content-Type": "application/json"
          }
        }
      );

      // Groq follows OpenAI format: res.data.choices[0].message.content
      return res.data?.choices?.[0]?.message?.content?.trim() || "";
    } catch (err) {
      console.error("Groq API error:", err.response?.data || err.message);
      throw new Error("Failed to get completion from Groq API");
    }
  }

  async analyzeKPIPerformance(kpiData) {
    const { assignment, reports, template, currentValue, targetValue, dueDate, feedbacks } = kpiData;
    
    const prompt = `
    As a performance analysis AI, analyze the following KPI data and provide insights:

    KPI: ${template.title}
    Description: ${template.description}
    Target Value: ${targetValue}
    Current Value: ${currentValue}
    Due Date: ${dueDate}
    Progress: ${((currentValue / targetValue) * 100).toFixed(1)}%

    Recent Reports:
    ${reports.slice(0, 5).map(report => 
      `- ${report.period} report on ${report.reportDate}: Value ${report.actualValue} (${report.notes || 'No notes'})`
    ).join('\n')}

    Manager Feedbacks:
    ${feedbacks?.length > 0
      ? feedbacks
          .map(
            (fb) =>
              `- From ${fb.managerName || 'Manager'} on ${fb.createdAt}: ${
                fb.comment
              }`
          )
          .join('\n')
      : 'None'
    }

    Please provide:
    1. Performance Analysis (2-3 sentences)
    2. Completion Probability (percentage)
    3. Risk Assessment (low/medium/high/critical)
    4. Key Insights (bullet points)
    5. Predicted completion date
    6. Confidence Score (0–1) considering:
    - Number of reports
    - Progress trend (improving or declining)
    - Missed or delayed milestones
    - Tone of manager feedback
    - Proximity to target vs due date
    7. Confidence Factors (bullet points explaining why the confidence score was assigned).

    Format your response as JSON:
    {
      "analysis": "your analysis here",
      "completionProbability": 85,
      "riskLevel": "medium",
      "insights": ["insight 1", "insight 2"],
      "predictedCompletion": "2024-12-15",
      "confidenceScore": 0.8
    }
    `;

    try {
      const response = await this.generateCompletion(prompt, { temperature: 0.3 });
      return this.parseJSONResponse(response);
    } catch (error) {
      console.error('Error analyzing KPI performance:', error);
      return this.getFallbackAnalysis(kpiData);
    }
  }

  async generateResourceRecommendations(kpiData, userProfile = {}) {
    const { assignment, template, currentValue, targetValue, reports } = kpiData;
    const gap = targetValue - currentValue;
    const progressRate = this.calculateProgressRate(reports);

    const prompt = `
    As a learning and development AI, recommend resources for improving KPI performance:

    KPI: ${template.title}
    Description: ${template.description}
    Current Gap: ${gap} (${((gap / targetValue) * 100).toFixed(1)}% to go)
    Progress Rate: ${progressRate} per period
    Department: ${userProfile.department || 'Unknown'}
    Role: ${userProfile.role || 'Unknown'}

    Performance Issues Identified:
    ${this.identifyPerformanceIssues(kpiData)}

    Please recommend 3-5 resources that would help improve performance. Include:
    1. Resource title
    2. Type (course/article/video/tool/book)
    3. Description (1-2 sentences)
    4. Estimated duration
    5. Priority (high/medium/low)
    6. Category/tags

    Format as JSON array:
    [
      {
        "title": "Resource Title",
        "type": "course",
        "description": "Description here",
        "estimatedDuration": "2 hours",
        "priority": "high",
        "category": "skill-development",
        "tags": ["tag1", "tag2"],
        "url": "https://example.com"
      }
    ]
    `;

    try {
      const response = await this.generateCompletion(prompt, { temperature: 0.6 });
      return this.parseJSONResponse(response);
    } catch (error) {
      console.error('Error generating recommendations:', error);
      return this.getFallbackRecommendations(template.title);
    }
  }

  async generateDailyReminder(kpiData, insights) {
    const { assignment, template, currentValue, targetValue, dueDate } = kpiData;
    const daysUntilDue = Math.ceil((new Date(dueDate) - new Date()) / (1000 * 60 * 60 * 24));

    const prompt = `
    Create a motivational daily reminder for a user working on their KPI:

    KPI: ${template.title}
    Progress: ${((currentValue / targetValue) * 100).toFixed(1)}%
    Days remaining: ${daysUntilDue}
    Risk level: ${insights?.riskLevel || 'medium'}

    Create a brief, encouraging message (2-3 sentences) that:
    1. Acknowledges current progress
    2. Provides motivation
    3. Suggests a specific action for today

    Keep it positive and actionable.
    `;

    try {
      const response = await this.generateCompletion(prompt, { temperature: 0.8 });
      return response.trim();
    } catch (error) {
      return `You're ${((currentValue / targetValue) * 100).toFixed(1)}% towards your ${template.title} goal! Keep pushing forward - every small step counts towards your success.`;
    }
  }

  async generateImprovementSuggestions(kpiData, managerFeedback = []) {
    const { template, reports, currentValue, targetValue } = kpiData;
    
    const prompt = `
    Based on KPI performance data and manager feedback, suggest specific improvements:

    KPI: ${template.title}
    Current Performance: ${currentValue}/${targetValue}
    
    Recent Performance Trend:
    ${reports.slice(0, 3).map(report => 
      `${report.period}: ${report.actualValue} (${report.notes || 'No notes'})`
    ).join('\n')}

    Manager Feedback:
    ${managerFeedback.map(feedback => feedback.managerComment).join('\n')}

    Provide 3-5 specific, actionable improvement suggestions. Each should include:
    1. The specific action
    2. Expected impact
    3. Timeline to implement

    Format as JSON array:
    [
      {
        "action": "Specific action to take",
        "impact": "Expected improvement",
        "timeline": "1-2 weeks",
        "priority": "high"
      }
    ]
    `;

    try {
      const response = await this.generateCompletion(prompt, { temperature: 0.5 });
      return this.parseJSONResponse(response);
    } catch (error) {
      return this.getFallbackSuggestions();
    }
  }

  parseJSONResponse(response) {
    try {
      // Clean the response to extract JSON
      const jsonMatch = response.match(/\{[\s\S]*\}|\[[\s\S]*\]/);
      if (jsonMatch) {
        return JSON.parse(jsonMatch[0]);
      }
      throw new Error('No JSON found in response');
    } catch (error) {
      console.error('Failed to parse JSON response:', error);
      return null;
    }
  }

  calculateProgressRate(reports) {
    if (reports.length < 2) return 0;
    
    const sortedReports = reports.sort((a, b) => new Date(a.reportDate) - new Date(b.reportDate));
    const latest = sortedReports[sortedReports.length - 1];
    const previous = sortedReports[sortedReports.length - 2];
    
    return latest.actualValue - previous.actualValue;
  }

  identifyPerformanceIssues(kpiData) {
    const { currentValue, targetValue, reports, dueDate } = kpiData;
    const issues = [];
    
    const progress = (currentValue / targetValue) * 100;
    const daysUntilDue = Math.ceil((new Date(dueDate) - new Date()) / (1000 * 60 * 60 * 24));
    
    if (progress < 50 && daysUntilDue < 30) {
      issues.push("Behind schedule with limited time remaining");
    }
    
    if (reports.length > 2) {
      const recentReports = reports.slice(0, 3);
      const trend = recentReports[0].actualValue - recentReports[2].actualValue;
      if (trend <= 0) {
        issues.push("Stagnant or declining performance trend");
      }
    }
    
    if (progress < 25) {
      issues.push("Significantly below target performance");
    }
    
    return issues.join(', ') || "General performance optimization needed";
  }

  getFallbackAnalysis(kpiData) {
    const { currentValue, targetValue, dueDate, reports = [], feedbacks = [] } = kpiData;
    const progress = (currentValue / targetValue) * 100;
    const daysUntilDue = Math.ceil((new Date(dueDate) - new Date()) / (1000 * 60 * 60 * 24));
    
    let riskLevel = 'low';
    if (progress < 50 && daysUntilDue < 30) riskLevel = 'high';
    else if (progress < 70) riskLevel = 'medium';

    let confidenceScore = 0.05;

    if (reports.length >= 5) confidenceScore += 0.25;
    if (reports.length >= 10) confidenceScore += 0.25;

    if (progress >= 80) confidenceScore += 0.1;
    if (progress < 10) confidenceScore -= 0.1;

    if (progress < 50 && daysUntilDue < 10) confidenceScore -= 0.1;

    confidenceScore = Math.min(1, Math.max(0, confidenceScore));

    const confidenceFactors = [
      `${reports.length} reports available`,
      `Progress at ${progress.toFixed(1)}%`,
      `Deadline in ${daysUntilDue} days`,
      riskLevel === 'high' ? 'Behind schedule' : 'On track',
      feedbacks.length > 0
        ? `${feedbacks.length} manager feedback items considered`
        : 'No feedback data available'
    ];

    return {
        analysis: `Current progress is ${progress.toFixed(
          1
        )}% with ${daysUntilDue} days remaining.`,
        completionProbability: Math.min(
          95,
          Math.max(10, progress + daysUntilDue * 2)
        ),
        riskLevel,
        insights: [
          'Monitor progress closely',
          'Consider allocating additional resources',
          'Review recent reports for performance patterns'
        ],
        predictedCompletion: new Date(
          Date.now() + daysUntilDue * 1.2 * 24 * 60 * 60 * 1000
        )
          .toISOString()
          .split('T')[0],
        confidenceScore,
        confidenceFactors
      };
    
  }

  getFallbackRecommendations(kpiTitle) {
    return [
      {
        title: `${kpiTitle} Best Practices Guide`,
        type: "article",
        description: "Comprehensive guide covering best practices and strategies.",
        estimatedDuration: "30 minutes",
        priority: "high",
        category: "skill-development",
        tags: ["best-practices", "guide"],
        url: "#"
      }
    ];
  }

  getFallbackSuggestions() {
    return [
      {
        action: "Review current processes and identify bottlenecks",
        impact: "Improved efficiency and faster progress",
        timeline: "1 week",
        priority: "high"
      }
    ];
  }
}

module.exports = new OllamaService();