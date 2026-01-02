const jwt = require('jsonwebtoken');
const { User, Role, Department, Company } = require('../models');
require('dotenv').config();

/**
 * Main authentication middleware
 * Verifies JWT token and attaches user to request
 */
const authenticateToken = async (req, res, next) => {
  let token = req.header('Authorization');

  // Check if the token exists
  if (!token) {
    return res.status(401).json({ 
      message: 'No token, authorization denied',
      code: 'NO_TOKEN'
    });
  }

  // Handle cases where the token might be prefixed with "Bearer "
  if (token.startsWith('Bearer ')) {
    token = token.split(' ')[1];
  }

  try {
    // Verify and decode the token using the secret key
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // Verify it's an access token (not a password reset token, etc.)
    if (decoded.type && decoded.type !== 'access') {
      return res.status(401).json({ 
        message: 'Invalid token type',
        code: 'INVALID_TOKEN_TYPE'
      });
    }

    // Fetch user details from the database with company info
    const user = await User.findOne({
      where: { id: decoded.id },
      attributes: [
        'id', 'firstName', 'surname', 'email', 'roleId', 'departmentId', 
        'employeeType', 'profileImage', 'settings', 'companyId', 'isCompanyAdmin'
      ],
      include: [
        {
          model: Role,
          attributes: ['id', 'name', 'permissions'],
          as: 'role' 
        },
        {
          model: Department,
          attributes: ['id', 'name'],
          as: 'department'
        },
        {
          model: Company,
          attributes: ['id', 'name', 'slug', 'subscriptionStatus', 'subscriptionPlan', 'features', 'trialEndDate'],
          as: 'company'
        }
      ]
    });

    if (!user) {
      return res.status(401).json({ 
        message: 'User not found',
        code: 'USER_NOT_FOUND'
      });
    }

    // Check if company subscription is valid
    if (user.company) {
      const { subscriptionStatus, trialEndDate } = user.company;
      
      if (subscriptionStatus === 'expired' || subscriptionStatus === 'cancelled') {
        return res.status(403).json({
          message: 'Your company subscription has expired. Please renew to continue.',
          code: 'SUBSCRIPTION_EXPIRED'
        });
      }

      // Check if trial has ended
      if (subscriptionStatus === 'trialing' && trialEndDate) {
        const now = new Date();
        if (now > new Date(trialEndDate)) {
          return res.status(403).json({
            message: 'Your free trial has ended. Please subscribe to continue.',
            code: 'TRIAL_ENDED'
          });
        }
      }
    }

    // Attach the full user details to the request object
    req.user = user;

    next();
  } catch (error) {
    console.error('Authentication error:', error.name, error.message);
    
    // Handle specific JWT errors
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({ 
        message: 'Token has expired',
        code: 'TOKEN_EXPIRED',
        expiredAt: error.expiredAt
      });
    }
    
    if (error.name === 'JsonWebTokenError') {
      return res.status(401).json({ 
        message: 'Invalid token',
        code: 'INVALID_TOKEN'
      });
    }
    
    if (error.name === 'NotBeforeError') {
      return res.status(401).json({ 
        message: 'Token not yet valid',
        code: 'TOKEN_NOT_VALID_YET'
      });
    }

    res.status(401).json({ 
      message: 'Token is not valid',
      code: 'AUTHENTICATION_FAILED'
    });
  }
};

/**
 * Middleware to require company admin privileges
 */
const requireCompanyAdmin = (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({
      message: 'Authentication required',
      code: 'NOT_AUTHENTICATED'
    });
  }

  if (!req.user.isCompanyAdmin) {
    return res.status(403).json({
      message: 'Company admin privileges required',
      code: 'NOT_COMPANY_ADMIN'
    });
  }

  // Verify the user is accessing their own company's resources
  const { companyId } = req.params;
  if (companyId && parseInt(companyId) !== req.user.companyId) {
    return res.status(403).json({
      message: 'Access denied to this company',
      code: 'COMPANY_ACCESS_DENIED'
    });
  }

  next();
};

/**
 * Middleware to ensure tenant isolation
 * Adds companyId filter to requests automatically
 */
const ensureTenantIsolation = (req, res, next) => {
  if (!req.user || !req.user.companyId) {
    return res.status(403).json({
      message: 'Company context required',
      code: 'NO_COMPANY_CONTEXT'
    });
  }

  // Add companyId to query/body for filtering
  req.tenantId = req.user.companyId;
  
  next();
};

/**
 * Middleware to check if user has a specific feature enabled
 */
const requireFeature = (featureName) => {
  return (req, res, next) => {
    if (!req.user || !req.user.company) {
      return res.status(403).json({
        message: 'Company context required',
        code: 'NO_COMPANY_CONTEXT'
      });
    }

    const features = req.user.company.features || {};
    
    if (!features[featureName]) {
      return res.status(403).json({
        message: `This feature (${featureName}) is not available on your current plan`,
        code: 'FEATURE_NOT_AVAILABLE',
        feature: featureName
      });
    }

    next();
  };
};

/**
 * Middleware to check subscription is active (not just trialing)
 */
const requireActiveSubscription = (req, res, next) => {
  if (!req.user || !req.user.company) {
    return res.status(403).json({
      message: 'Company context required',
      code: 'NO_COMPANY_CONTEXT'
    });
  }

  if (req.user.company.subscriptionStatus !== 'active') {
    return res.status(403).json({
      message: 'An active subscription is required for this action',
      code: 'SUBSCRIPTION_REQUIRED',
      currentStatus: req.user.company.subscriptionStatus
    });
  }

  next();
};

// Export both the default middleware and named exports
module.exports = authenticateToken;
module.exports.authenticateToken = authenticateToken;
module.exports.requireCompanyAdmin = requireCompanyAdmin;
module.exports.ensureTenantIsolation = ensureTenantIsolation;
module.exports.requireFeature = requireFeature;
module.exports.requireActiveSubscription = requireActiveSubscription;
