const sequelize = require('../config/sequelizeConfig');
const User = require('./User');
const Department = require('./Department');
const Role = require('./Role');
const Request = require('./Request');
const Response = require('./Response');
const RequestApprover = require('./RequestApprover');
const KPITemplate = require('./KPITemplate');
const KPIAssignment = require('./KPIAssignment');
const KPIReport = require('./KPIReport');
const KPIFeedback = require('./KPIFeedback');
const RecommendedResource = require('./RecommendedResource');
const AIInsight = require('./AIInsight');

// Define associations

// Department associations
Department.hasMany(User, { foreignKey: 'departmentId', as: 'users' });
Department.hasMany(Request, { foreignKey: 'departmentId', as: 'requests' });

// Role associations
Role.hasMany(User, { foreignKey: 'roleId', as: 'users' });
Role.hasMany(Request, { foreignKey: 'roleId', as: 'requests' });
Role.hasMany(RequestApprover, { foreignKey: 'roleId' });

// User associations
User.belongsTo(Department, { foreignKey: 'departmentId', as: 'department' });
User.belongsTo(Role, { foreignKey: 'roleId', as: 'role' });
User.hasMany(Request, { foreignKey: 'userId', as: 'requests' });

// Request associations
Request.belongsTo(User, { foreignKey: 'userId', as: 'user' });
Request.belongsTo(Department, { foreignKey: 'departmentId', as: 'requestDepartment' });
Request.belongsTo(Role, { foreignKey: 'roleId', as: 'role' });
Request.hasMany(RequestApprover, { foreignKey: 'requestId', as: 'approvers' });

RequestApprover.belongsTo(Request, { foreignKey: 'requestId' });
RequestApprover.belongsTo(Role, { foreignKey: 'roleId' });
RequestApprover.belongsTo(User, { foreignKey: 'userId', as: 'user' });

// KPITemplate belongs to Department
KPITemplate.belongsTo(Department, { foreignKey: 'departmentId' });
Department.hasMany(KPITemplate, { foreignKey: 'departmentId' });

// KPITemplate created by User (Admin/HoD)
KPITemplate.belongsTo(User, { foreignKey: 'createdBy', as: 'creator' });

// KPIAssignment relations
KPIAssignment.belongsTo(User, { foreignKey: 'staffId', as: 'staff' });
KPIAssignment.belongsTo(KPITemplate, { foreignKey: 'kpiTemplateId' });
User.hasMany(KPIAssignment, { foreignKey: 'staffId' });

// KPIReport relations
KPIReport.belongsTo(User, { foreignKey: 'staffId', as: 'staff' });
KPIReport.belongsTo(KPITemplate, { foreignKey: 'kpiTemplateId' });
User.hasMany(KPIReport, { foreignKey: 'staffId' });

// KPIFeedback
KPIFeedback.belongsTo(KPIReport, { foreignKey: 'reportId' });
KPIReport.hasOne(KPIFeedback, { foreignKey: 'reportId' });

KPITemplate.hasMany(RecommendedResource, { foreignKey: 'suggestedForKpiId', as: 'resources' });
RecommendedResource.belongsTo(KPITemplate, { foreignKey: 'suggestedForKpiId', as: 'kpi' });

Department.hasMany(RecommendedResource, { foreignKey: 'suggestedForDepartmentId', as: 'departmentResources' });
Role.hasMany(RecommendedResource, { foreignKey: 'suggestedForRoleId', as: 'roleResources' });

KPIAssignment.hasMany(KPIReport, {foreignKey: 'kpiAssignmentId', as: 'KPIReports'});
KPIReport.belongsTo(KPIAssignment, {foreignKey: 'kpiAssignmentId', as: 'kpiAssignment'});

// AIInsight associations
AIInsight.belongsTo(KPIAssignment, { foreignKey: 'kpiAssignmentId', as: 'kpiAssignment' });
KPIAssignment.hasMany(AIInsight, { foreignKey: 'kpiAssignmentId', as: 'aiInsights' });


// RecommendedResource associations
RecommendedResource.belongsTo(User, { foreignKey: 'suggestedForUserId', as: 'suggestedUser' });
User.hasMany(RecommendedResource, { foreignKey: 'suggestedForUserId', as: 'userRecommendations' });

AIInsight.belongsTo(User, { foreignKey: 'staffId', as: 'staff' });
AIInsight.belongsTo(KPIAssignment, { foreignKey: 'kpiAssignmentId' });
User.hasMany(AIInsight, { foreignKey: 'staffId' });
KPIAssignment.hasMany(AIInsight, { foreignKey: 'kpiAssignmentId' });

AIInsight.hasMany(RecommendedResource, { foreignKey: 'insightId', as: 'recommendedResources' });
RecommendedResource.belongsTo(AIInsight, { foreignKey: 'insightId', as: 'insight' });


module.exports = {
  sequelize,
  User,
  Department,
  Role,
  Request,
  Response,
  RequestApprover,
  KPITemplate,
  KPIAssignment,
  KPIReport,
  KPIFeedback,
  AIInsight,
  RecommendedResource
};

