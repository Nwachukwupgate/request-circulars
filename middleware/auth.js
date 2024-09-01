const jwt = require('jsonwebtoken');
const { User } = require('../models'); // Adjust the path as necessary
require('dotenv').config();

module.exports = async (req, res, next) => {
  let token = req.header('Authorization');

  // Check if the token exists
  if (!token) {
    return res.status(401).json({ message: 'No token, authorization denied' });
  }

  // Handle cases where the token might be prefixed with "Bearer "
  if (token.startsWith('Bearer ')) {
    token = token.split(' ')[1];
  }

  try {
    // Verify and decode the token using the secret key
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    
    // Fetch the full user details from the database using the user ID from the token
    const user = await User.findOne({
      where: { id: decoded.id }, // Use the user ID from the decoded token
      attributes: ['id', 'firstName', 'surname', 'email', 'roleId', 'departmentId', 'employeeType'], // Include necessary fields
    });

    if (!user) {
      return res.status(401).json({ message: 'User not found' });
    }

    // Attach the full user details to the request object
    req.user = user;

    next();
  } catch (error) {
    console.error('Authentication error:', error); // Log the error for debugging
    res.status(401).json({ message: 'Token is not valid' });
  }
};
