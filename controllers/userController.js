const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Department = require('../models/Department');
const Role = require('../models/Role');
const transporter = require('../config/emailConfig');
const { generatePassword } = require('../utils/emailTemplate');
const sendEmail = require('../utils/sendEmail')

exports.registerUser = async (req, res) => {
  const { firstName, surname, email, departmentId, roleId, employeeType } = req.body;

  try {
      // Validate department and role
      const department = await Department.findByPk(departmentId);
      const role = await Role.findByPk(roleId);

      if (!department || !role) {
          return res.status(400).json({ message: 'Invalid department or role' });
      }

      // Check if email already exists
      const existingUser = await User.findOne({ where: { email } });
      if (existingUser) {
          return res.status(409).json({ message: 'Email already in use' });
      }

      // Generate and hash password
      const password = generatePassword(email, firstName);
      const hashedPassword = await bcrypt.hash(password, 10);

      // Create new user
      const newUser = await User.create({
          firstName,
          surname,
          email,
          password: hashedPassword,
          departmentId,
          roleId,
          employeeType,
      });

      // Generate JWT token
      const token = jwt.sign(
          { id: newUser.id, email: newUser.email },
          process.env.JWT_SECRET,
          { expiresIn: '1d' }
      );

      // Send email
      const mailOptions = {
          from: 'demorequest@zohomail.com',
          to: email,
          subject: "Your Login details!",
          html: `
              <!doctype html>
              <html>
                  <head>
                      <meta http-equiv="Content-Type" content="text/html; charset=UTF-8">
                  </head>
                  <body style="font-family: sans-serif;">
                      <div style="display: block; margin: auto; max-width: 600px;" class="main">
                          <h1 style="font-size: 18px; font-weight: bold; margin-top: 20px">Congrats you are now registered in GMH circular/Request System!</h1>
                          <p>Login with</p>
                          <p>${email}</p>
                          <p>${password}</p>
                      </div>
                      <style>
                          .main { background-color: white; }
                          a:hover { border-left-width: 1em; min-height: 2em; }
                      </style>
                  </body>
              </html>
          `,
      };

      transporter.sendMail(mailOptions, (error, info) => {
          if (error) {
              console.log(error);
              // Rollback user creation if email fails
              User.destroy({ where: { email } });
              res.status(500).json({ message: 'User created but email sending failed check app for password', error });
          } else {
              console.log('Email sent: ' + info.response);
              res.status(201).json({ newUser, token, message: `${firstName} account created successfully!` });
          }
      });

  } catch (error) {
      console.error('Error:', error);
      res.status(500).json({ message: 'Server error', error });
  }
};


exports.getUserDetails = async (req, res) => {
  try {
    // Extract the token from the Authorization header
    let token = req.header('Authorization');
    
    // Check if the token is present
    if (!token) {
      return res.status(401).json({ message: 'Access denied, no token provided' });
    }

    // Handle cases where the token might be prefixed with "Bearer "
    if (token.startsWith('Bearer ')) {
      token = token.split(' ')[1];
    }
    console.log("token", token);
    
    // Verify and decode the token to get the user ID
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const userId = decoded.id;
    // console.log("id", userId);
    
    // Find the user by ID and select only the relevant attributes
    const user = await User.findByPk(userId, {
      attributes: ['id', 'firstName', 'surname', 'email', 'employeeType'],
      include: [
        {
          model: Department,
          as: 'department', // Alias must match the one used in User model association
          attributes: ['id', 'name'],
        },
        {
          model: Role,
          as: 'role', // Alias must match the one used in User model association
          attributes: ['id', 'name'],
        },
      ],
    });

    // console.log("user", user);
    

    // If the user is not found, return a 404 error
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    // Return the user details
    res.status(200).json(user);
  } catch (error) {
    console.error('Error fetching user details:', error);
    res.status(500).json({ message: 'Server error', error });
  }
};

exports.getAllEmployees = async (req, res) => {
  try {
    // Extract pagination parameters from the request query
    const limit = parseInt(req.query.limit, 10) || 10; // Default to 10 employees per page
    const offset = parseInt(req.query.offset, 10) || 0; // Default to starting at the first employee

    // Use findAndCountAll to get employees with limit, offset, and sorting
    const { count, rows } = await User.findAndCountAll({
      attributes: ['id', 'firstName', 'surname', 'email', 'employeeType'],
      include: [
        {
          model: Department,
          as: 'department', // Ensure this alias matches your association in the User model
          attributes: ['id', 'name'],
        },
        {
          model: Role,
          as: 'role', // Ensure this alias matches your association in the User model
          attributes: ['id', 'name'],
        },
      ],
      order: [['createdAt', 'DESC']], // Order by creation date, newest first
      limit,
      offset,
    });

    // Respond with the list of employees, the count, and pagination info
    res.status(200).json({ count, employees: rows, limit, offset });
  } catch (error) {
    // Handle any errors that occur
    console.error('Error fetching employees:', error);
    res.status(500).json({ error: 'An error occurred while fetching employees' });
  }
};

exports.getEveryEmployee = async (req, res) => {
  try {
    const employees = await User.findAll({
      attributes: ['id', 'firstName', 'surname', 'email', 'employeeType'],
      include: [
        {
          model: Department,
          as: 'department', // Ensure this alias matches your association in the User model
          attributes: ['id', 'name'],
        },
        {
          model: Role,
          as: 'role', // Ensure this alias matches your association in the User model
          attributes: ['id', 'name'],
        },
      ],
      order: [['createdAt', 'DESC']], // Order by creation date, newest first
    });

    res.status(200).json({ employees });
  } catch (error) {
    console.error('Error fetching employees:', error);
    res.status(500).json({ error: 'An error occurred while fetching employees' });
  }
};


