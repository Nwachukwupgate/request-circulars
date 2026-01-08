const User = require('../models/User');
const Request = require('../models/Request');
const Circular = require('../models/Circular');
const Department = require('../models/Department');
const DailyStats = require('../models/DailyStats')
const getDashboardData = require('../utils/dashboard');
const { Op } = require('sequelize');

exports.getData = async (req, res) => {
    try {
      const companyId = req.user?.companyId;
      
      if (!companyId) {
        return res.status(403).json({ message: 'Company context required' });
      }

      // Fetch total number of employees for this company
      const totalEmployees = await User.count({
        where: { companyId }
      });
  
      // Fetch total number of rejected requests for this company
      // Requests are scoped via userId -> User.companyId
      const companyUsers = await User.findAll({
        where: { companyId },
        attributes: ['id']
      });
      const companyUserIds = companyUsers.map(u => u.id);
      
      const totalRejectedRequests = companyUserIds.length > 0 ? await Request.count({
        where: {
          finalStatus: 'rejected',
          userId: { [Op.in]: companyUserIds }
        }
      }) : 0;
  
      // Fetch total number of approved requests for this company
      const totalApprovedRequests = companyUserIds.length > 0 ? await Request.count({
        where: {
          finalStatus: 'approved',
          userId: { [Op.in]: companyUserIds }
        }
      }) : 0;
  
      // Fetch total number of circulars for this company
      // Circulars are scoped via departmentId -> Department.companyId
      const companyDepartments = await Department.findAll({
        where: { companyId },
        attributes: ['id']
      });
      const companyDepartmentIds = companyDepartments.map(d => d.id);
      
      // Note: Circulars don't have direct companyId, but we can filter by department
      // For company-wide circulars, we need to check if they target company departments
      const totalCirculars = await Circular.count({
        where: {
          [Op.or]: [
            { targetType: 'company' },
            {
              targetType: 'department',
              target: {
                [Op.overlap]: companyDepartmentIds.map(id => String(id))
              }
            }
          ]
        }
      });

      //fetch total departments for this company
      const totalDepartments = await Department.count({
        where: { companyId }
      });

      // Fetch today's and yesterday's statistics
    const today = new Date().toISOString().split('T')[0];
    const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0];

    const todayStats = await DailyStats.findOne({ where: { date: today } });
    const yesterdayStats = await DailyStats.findOne({ where: { date: yesterday } });

    const percentageChange = (current, previous) => {
      if (previous === 0) return current > 0 ? 100 : 0;
      return ((current - previous) / previous) * 100;
    };

    // Calculate percentage increases
    const employeeIncrease = percentageChange(
      todayStats ? todayStats.totalEmployees : totalEmployees,
      yesterdayStats ? yesterdayStats.totalEmployees : 0
    );

    const rejectedRequestsIncrease = percentageChange(
      todayStats ? todayStats.totalRejectedRequests : totalRejectedRequests,
      yesterdayStats ? yesterdayStats.totalRejectedRequests : 0
    );

    const approvedRequestsIncrease = percentageChange(
      todayStats ? todayStats.totalApprovedRequests : totalApprovedRequests,
      yesterdayStats ? yesterdayStats.totalApprovedRequests : 0
    );

    const circularsIncrease = percentageChange(
      todayStats ? todayStats.totalCirculars : totalCirculars,
      yesterdayStats ? yesterdayStats.totalCirculars : 0
    );
  
      // Respond with aggregated data
      res.status(200).json({
        totalEmployees,
        totalRejectedRequests,
        totalApprovedRequests,
        totalCirculars,
        totalDepartments,
        employeeIncrease,
        rejectedRequestsIncrease,
        approvedRequestsIncrease,
        circularsIncrease
      });
    } catch (error) {
      console.error('Error fetching data:', error);
      res.status(500).json({
        message: 'Server error',
        error
      });
    }
  };

exports.getDashboard = async (req, res) => {
  try {
    const user = req.user; // from auth middleware
    const { period } = req.query;

    const data = await getDashboardData(user, period || 'monthly');

    res.json({ success: true, data });
  } catch (error) {
    console.error('Dashboard error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};