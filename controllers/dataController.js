const User = require('../models/User');
const Request = require('../models/Request');
const Circular = require('../models/Circular');
const Department = require('../models/Department');
const DailyStats = require('../models/DailyStats')
const getDashboardData = require('../utils/dashboard');

exports.getData = async (req, res) => {
    try {
      // Fetch total number of employees
      const totalEmployees = await User.count();
  
      // Fetch total number of rejected requests
      const totalRejectedRequests = await Request.count({
        where: {
          finalStatus: 'rejected'
        }
      });
  
      // Fetch total number of approved requests
      const totalApprovedRequests = await Request.count({
        where: {
          finalStatus: 'approved'
        }
      });
  
      // Fetch total number of circulars
      const totalCirculars = await Circular.count();

      //fetch total departments
      const totalDepartments = await Department.count();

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