const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Department = require('../models/Department');
const Role = require('../models/Role');
const Company = require('../models/Company');
const { buildSubscriptionPayload } = require('../utils/subscriptionAccess');
const transporter = require('../config/emailConfig');
const { generatePassword } = require('../utils/emailTemplate');
const sendEmail = require('../utils/sendEmail');
const cloudinary = require('../config/cloudinaryConfig');

const getInitials = (firstName, surname) => {
  return `${firstName[0]}${surname[0]}`.toUpperCase();
};

exports.registerUser = async (req, res) => {
  const { firstName, surname, email, departmentId, roleId, employeeType, phone, bio, location, jobTitle } = req.body;
  const companyId = req.user?.companyId;

  if (!companyId) {
    return res.status(403).json({ message: 'Company context required' });
  }

  try {
      // Validate department and role belong to the same company
      const department = await Department.findOne({ 
        where: { id: departmentId, companyId } 
      });
      const role = await Role.findOne({ 
        where: { id: roleId, companyId } 
      });

      if (!department || !role) {
          return res.status(400).json({ message: 'Invalid department or role, or they do not belong to your company' });
      }

      // Check if email already exists
      const existingUser = await User.findOne({ where: { email } });
      if (existingUser) {
          return res.status(409).json({ message: 'Email already in use' });
      }

      // Handle profile image upload if provided
      let profileImageUrl = null;
      if (req.file) {
          try {
              const result = await cloudinary.uploader.upload(req.file.path, {
                  folder: 'profile-images',
                  transformation: [
                      { width: 300, height: 300, crop: 'fill', gravity: 'face' }
                  ]
              });
              profileImageUrl = result.secure_url;
          } catch (uploadError) {
              console.error('Error uploading image:', uploadError);
              // Continue without image if upload fails
          }
      }

      // Generate and hash password
      const password = generatePassword(email, firstName);
      const hashedPassword = await bcrypt.hash(password, 10);

      // Create new user with all fields including companyId
      const newUser = await User.create({
          firstName,
          surname,
          email,
          password: hashedPassword,
          companyId,
          departmentId,
          roleId,
          employeeType,
          phone: phone || null,
          bio: bio || null,
          location: location || null,
          jobTitle: jobTitle || null,
          profileImage: profileImageUrl,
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
    
    // Verify and decode the token to get the user ID
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const userId = decoded.id;
    
    // Find the user by ID and select only the relevant attributes
    const user = await User.findByPk(userId, {
      attributes: [
        'id', 'firstName', 'surname', 'email', 'employeeType', 'profileImage',
        'phone', 'bio', 'location', 'jobTitle', 'settings', 'lastActiveAt',
        'createdAt', 'companyId', 'isCompanyAdmin',
      ],
      include: [
        {
          model: Department,
          as: 'department',
          attributes: ['id', 'name'],
        },
        {
          model: Role,
          as: 'role',
          attributes: ['id', 'name'],
        },
        {
          model: Company,
          as: 'company',
          attributes: [
            'id', 'name', 'slug', 'country', 'subscriptionPlan', 'subscriptionStatus',
            'trialEndDate', 'subscriptionEndDate', 'billingCycle', 'billingType', 'currency',
            'lifetimeOfferEnabled', 'lifetimePurchasedAt', 'settings',
          ],
        },
      ],
    });

    // If the user is not found, return a 404 error
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    // Update last active timestamp
    await user.update({ lastActiveAt: new Date() });

    const subscription = buildSubscriptionPayload(user.company);

    res.status(200).json({
      ...user.toJSON(),
      subscription,
    });
  } catch (error) {
    console.error('Error fetching user details:', error);
    res.status(500).json({ message: 'Server error', error });
  }
};

// Update user profile
exports.updateProfile = async (req, res) => {
  try {
    const userId = req.user.id;
    const { firstName, surname, phone, bio, location, jobTitle } = req.body;

    const user = await User.findByPk(userId);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    // Update only allowed fields
    await user.update({
      firstName: firstName || user.firstName,
      surname: surname || user.surname,
      phone: phone !== undefined ? phone : user.phone,
      bio: bio !== undefined ? bio : user.bio,
      location: location !== undefined ? location : user.location,
      jobTitle: jobTitle !== undefined ? jobTitle : user.jobTitle,
    });

    // Return updated user
    const updatedUser = await User.findByPk(userId, {
      attributes: ['id', 'firstName', 'surname', 'email', 'employeeType', 'profileImage', 'phone', 'bio', 'location', 'jobTitle', 'settings'],
      include: [
        { model: Department, as: 'department', attributes: ['id', 'name'] },
        { model: Role, as: 'role', attributes: ['id', 'name'] },
      ],
    });

    res.status(200).json({ message: 'Profile updated successfully', user: updatedUser });
  } catch (error) {
    console.error('Error updating profile:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// Upload profile image
exports.uploadProfileImage = async (req, res) => {
  try {
    const userId = req.user.id;
    const { image } = req.body;

    if (!image) {
      return res.status(400).json({ message: 'No image provided' });
    }

    const user = await User.findByPk(userId);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    // Upload to cloudinary
    const cloudinary = require('cloudinary').v2;
    const { decode } = require('base64-arraybuffer');
    
    const arrayBuffer = decode(image.split(',')[1]);
    const imageBuffer = Buffer.from(arrayBuffer);

    const uploadImage = () =>
      new Promise((resolve, reject) => {
        const uploadStream = cloudinary.uploader.upload_stream(
          { folder: 'profile-images', public_id: `user-${userId}`, overwrite: true },
          (error, result) => {
            if (error) return reject(error);
            resolve(result.secure_url);
          }
        );
        uploadStream.end(imageBuffer);
      });

    const imageUrl = await uploadImage();

    // Update user profile image
    await user.update({ profileImage: imageUrl });

    res.status(200).json({ message: 'Profile image uploaded successfully', profileImage: imageUrl });
  } catch (error) {
    console.error('Error uploading profile image:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// Update user settings (notification preferences)
exports.updateSettings = async (req, res) => {
  try {
    const userId = req.user.id;
    const { settings } = req.body;

    const user = await User.findByPk(userId);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    // Merge new settings with existing
    const updatedSettings = {
      ...(user.settings || {}),
      ...settings
    };

    await user.update({ settings: updatedSettings });

    res.status(200).json({ message: 'Settings updated successfully', settings: updatedSettings });
  } catch (error) {
    console.error('Error updating settings:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// Get user settings
exports.getSettings = async (req, res) => {
  try {
    const userId = req.user.id;

    const user = await User.findByPk(userId, {
      attributes: ['settings']
    });

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    const defaultSettings = {
      emailOnCircular: true,
      emailOnRequest: true,
      emailOnKpiAssigned: true,
      emailOnKpiReminder: true,
      emailOnFeedback: true,
      pushNotifications: true,
      weeklyDigest: false,
      darkMode: false
    };

    res.status(200).json({ settings: user.settings || defaultSettings });
  } catch (error) {
    console.error('Error fetching settings:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

exports.getAllEmployees = async (req, res) => {
  try {
    const companyId = req.user?.companyId;
    
    if (!companyId) {
      return res.status(403).json({ message: 'Company context required' });
    }

    // Extract pagination parameters from the request query
    const limit = parseInt(req.query.limit, 10) || 10; // Default to 10 employees per page
    const offset = parseInt(req.query.offset, 10) || 0; // Default to starting at the first employee

    // Use findAndCountAll to get employees with limit, offset, and sorting
    const { count, rows } = await User.findAndCountAll({
      where: { companyId },
      attributes: [
        'id', 'firstName', 'surname', 'email', 'employeeType',
        'profileImage', 'phone', 'bio', 'location', 'jobTitle', 'lastActiveAt', 'createdAt'
      ],
      include: [
        {
          model: Department,
          as: 'department',
          attributes: ['id', 'name'],
          where: { companyId },
          required: false
        },
        {
          model: Role,
          as: 'role',
          attributes: ['id', 'name'],
          where: { companyId },
          required: false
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
    const companyId = req.user?.companyId;
    
    if (!companyId) {
      return res.status(403).json({ message: 'Company context required' });
    }

    const employees = await User.findAll({
      where: { companyId },
      attributes: [
        'id', 'firstName', 'surname', 'email', 'employeeType',
        'profileImage', 'phone', 'bio', 'location', 'jobTitle', 'lastActiveAt', 'createdAt'
      ],
      include: [
        {
          model: Department,
          as: 'department',
          attributes: ['id', 'name'],
          where: { companyId },
          required: false
        },
        {
          model: Role,
          as: 'role',
          attributes: ['id', 'name'],
          where: { companyId },
          required: false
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

exports.getAccessibleUsers = async (req, res) => {
  try {
    const { id, role, departmentId, companyId } = req.user;
    
    if (!companyId) {
      return res.status(403).json({ message: 'Company context required' });
    }

    const roleName = role.name.toLowerCase();

    let users;

    if (roleName === 'hod') {
      // HOD sees only users in their department within their company
      users = await User.findAll({
        where: { departmentId, companyId },
        include: [{ 
          model: Department, 
          as: 'department', 
          attributes: ['name'],
          where: { companyId },
          required: false
        }]
      });
    } else {
      // Need to fetch department name to check for "executive"
      const userWithDept = await User.findByPk(id, {
        include: [{ 
          model: Department, 
          as: 'department', 
          attributes: ['name'],
          where: { companyId },
          required: false
        }]
      });

      if (!userWithDept || !userWithDept.department || userWithDept.department.name.toLowerCase() !== 'executive') {
        return res.status(403).json({ message: 'Access denied. You must be an HOD or in the Executive department.' });
      }

      // Executive sees all users in their company
      users = await User.findAll({
        where: { companyId },
        include: [{ 
          model: Department, 
          as: 'department', 
          attributes: ['name'],
          where: { companyId },
          required: false
        }]
      });
    }

    const formatted = users.map(user => ({
      id: user.id,
      name: `${user.firstName} ${user.surname}`,
      department: user.department?.name || 'N/A',
      avatar: getInitials(user.firstName, user.surname)
    }));

    return res.status(200).json(formatted);
  } catch (error) {
    console.error('Error fetching accessible users:', error);
    return res.status(500).json({ message: 'Internal server error' });
  }
};

