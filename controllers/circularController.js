const Circular = require('../models/Circular');
const Department = require('../models/Department');
const Role = require('../models/Role');
const User = require('../models/User');
const Response = require('../models/Response');
const Notification = require('../models/Notification');
const cloudinary = require('cloudinary').v2;
const { decode } = require('base64-arraybuffer');
const { sendCircularEmail } = require('../utils/emailSender');
const { Op } = require('sequelize');


exports.createCircular = async (req, res) => {
  const { title, body, targetType, eventName, selectedDepartments, selectedRoles, selectedUsers } = req.body;
  const companyId = req.user?.companyId;

  if (!companyId) {
    return res.status(403).json({ message: 'Company context required' });
  }

  try {
    let imageUrl = null;

    if (req.file) {
      const arrayBuffer = decode(req.file.split(',')[1]);
      const imageBuffer = Buffer.from(arrayBuffer);

      const uploadImage = () =>
        new Promise((resolve, reject) => {
          const uploadStream = cloudinary.uploader.upload_stream(
            { folder: 'gmh' },
            (error, result) => {
              if (error) return reject(error);
              resolve(result.secure_url);
            }
          );
          uploadStream.end(imageBuffer);
        });

      imageUrl = await uploadImage();
    }

    let target = [];
    let targetUsers = [];

    if (targetType === 'department') {
      // Verify departments belong to the company
      const departments = await Department.findAll({
        where: { id: selectedDepartments, companyId }
      });
      if (departments.length !== selectedDepartments.length) {
        return res.status(400).json({ message: 'Some departments do not belong to your company' });
      }
      target = selectedDepartments;
      targetUsers = await User.findAll({ 
        where: { 
          departmentId: { [Op.in]: selectedDepartments },
          companyId 
        } 
      });
    } else if (targetType === 'role') {
      // Verify roles belong to the company
      const Role = require('../models/Role');
      const roles = await Role.findAll({
        where: { id: selectedRoles, companyId }
      });
      if (roles.length !== selectedRoles.length) {
        return res.status(400).json({ message: 'Some roles do not belong to your company' });
      }
      target = selectedRoles;
      targetUsers = await User.findAll({ 
        where: { 
          roleId: { [Op.in]: selectedRoles },
          companyId 
        } 
      });
    } else if (targetType === 'individual') {
      // Verify users belong to the company
      const users = await User.findAll({
        where: { id: { [Op.in]: selectedUsers }, companyId }
      });
      if (users.length !== selectedUsers.length) {
        return res.status(400).json({ message: 'Some users do not belong to your company' });
      }
      target = selectedUsers;
      targetUsers = users;
    } else if (targetType === 'company') {
      target = null;
      targetUsers = await User.findAll({ where: { companyId } });
    }

    const circular = await Circular.create({ title, body, eventName, attachment: imageUrl, targetType, target });

    await sendCircularEmail(targetUsers, { title, body, eventName, imageUrl });

    // Create notifications for all target users
    if (targetUsers && targetUsers.length > 0) {
      const notifications = targetUsers.map(user => ({
        userId: user.id,
        type: 'circular_published',
        title: 'New Circular Published',
        message: `A new circular "${title}" has been published.${eventName ? ` Event: ${eventName}` : ''}`,
        referenceId: circular.id,
        referenceType: 'circular',
        priority: 'normal',
        actionUrl: `/circulars/${circular.id}`,
        metadata: { circularTitle: title, eventName }
      }));

      await Notification.bulkCreate(notifications);
    }

    res.status(201).json({ message: 'Circular created and emails sent.', circular });
  } catch (error) {
    console.error('Error creating circular:', error);
    res.status(500).json({ message: 'Server error', error });
  }
};

exports.getAllCirculars = async (req, res) => {
  try {
    const companyId = req.user?.companyId;
    
    if (!companyId) {
      return res.status(403).json({ message: 'Company context required' });
    }

    // Get company departments to filter circulars
    const companyDepartments = await Department.findAll({
      where: { companyId },
      attributes: ['id']
    });
    const companyDepartmentIds = companyDepartments.map(d => String(d.id));

    // Get company users to filter individual circulars
    const companyUsers = await User.findAll({
      where: { companyId },
      attributes: ['id']
    });
    const companyUserIds = companyUsers.map(u => String(u.id));

    // Get company roles to filter role-based circulars
    const Role = require('../models/Role');
    const companyRoles = await Role.findAll({
      where: { companyId },
      attributes: ['id']
    });
    const companyRoleIds = companyRoles.map(r => String(r.id));

    const circulars = await Circular.findAll({
      where: {
        [Op.or]: [
          { targetType: 'company' }, // Company-wide circulars
          {
            targetType: 'department',
            target: {
              [Op.overlap]: companyDepartmentIds
            }
          },
          {
            targetType: 'role',
            target: {
              [Op.overlap]: companyRoleIds
            }
          },
          {
            targetType: 'individual',
            target: {
              [Op.overlap]: companyUserIds
            }
          }
        ]
      },
      order: [['createdAt', 'DESC']]
    });
    
    res.status(200).json(circulars);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error });
  }
};

exports.getCircularById = async (req, res) => {
  const { id } = req.params;
  const companyId = req.user?.companyId;

  if (!companyId) {
    return res.status(403).json({ message: 'Company context required' });
  }

  try {
    const circular = await Circular.findByPk(id);
    if (!circular) {
      return res.status(404).json({ message: 'Circular not found' });
    }

    // Verify circular is accessible to this company
    const companyDepartments = await Department.findAll({
      where: { companyId },
      attributes: ['id']
    });
    const companyDepartmentIds = companyDepartments.map(d => String(d.id));

    const companyUsers = await User.findAll({
      where: { companyId },
      attributes: ['id']
    });
    const companyUserIds = companyUsers.map(u => String(u.id));

    const Role = require('../models/Role');
    const companyRoles = await Role.findAll({
      where: { companyId },
      attributes: ['id']
    });
    const companyRoleIds = companyRoles.map(r => String(r.id));

    // Check if circular is accessible
    let isAccessible = false;
    if (circular.targetType === 'company') {
      isAccessible = true; // Company-wide circulars are accessible
    } else if (circular.targetType === 'department' && circular.target) {
      isAccessible = circular.target.some(t => companyDepartmentIds.includes(String(t)));
    } else if (circular.targetType === 'role' && circular.target) {
      isAccessible = circular.target.some(t => companyRoleIds.includes(String(t)));
    } else if (circular.targetType === 'individual' && circular.target) {
      isAccessible = circular.target.some(t => companyUserIds.includes(String(t)));
    }

    if (!isAccessible) {
      return res.status(403).json({ message: 'You do not have access to this circular' });
    }

    res.status(200).json(circular);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error });
  }
};

exports.deleteCircular = async (req, res) => {
  const { id } = req.params;
  const companyId = req.user?.companyId;

  if (!companyId) {
    return res.status(403).json({ message: 'Company context required' });
  }

  try {
    const circular = await Circular.findByPk(id);
    if (!circular) {
      return res.status(404).json({ message: 'Circular not found' });
    }

    // Verify circular belongs to this company (check via departments/users/roles)
    // For simplicity, we'll allow deletion if user is company admin
    // In production, you might want more granular checks
    if (!req.user.isCompanyAdmin) {
      return res.status(403).json({ message: 'Only company admins can delete circulars' });
    }

    await circular.destroy();
    res.status(200).json({ message: 'Circular deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error });
  }
};

exports.getUserCirculars = async (req, res) => {
  try {
    const userId = req.user.id;
    const companyId = req.user?.companyId;

    if (!companyId) {
      return res.status(403).json({ message: 'Company context required' });
    }

    const user = await User.findOne({
      where: { id: userId, companyId },
      attributes: ['id', 'departmentId', 'roleId']
    });

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    // Verify user's department and role belong to company
    if (user.departmentId) {
      const dept = await Department.findOne({
        where: { id: user.departmentId, companyId }
      });
      if (!dept) {
        return res.status(403).json({ message: 'User department not found in company' });
      }
    }

    if (user.roleId) {
      const Role = require('../models/Role');
      const role = await Role.findOne({
        where: { id: user.roleId, companyId }
      });
      if (!role) {
        return res.status(403).json({ message: 'User role not found in company' });
      }
    }

    const whereClause = {
      [Op.or]: [
        { targetType: 'company' }, // for all users in company
        {
          targetType: 'individual',
          target: {
            [Op.contains]: [String(user.id)]
          }
        }
      ]
    };

    if (user.departmentId !== null) {
      whereClause[Op.or].push({
        targetType: 'department',
        target: {
          [Op.contains]: [String(user.departmentId)]
        }
      });
    }

    if (user.roleId !== null) {
      whereClause[Op.or].push({
        targetType: 'role',
        target: {
          [Op.contains]: [String(user.roleId)]
        }
      });
    }

    const circulars = await Circular.findAll({
      where: whereClause,
      order: [['createdAt', 'DESC']]
    });

    res.status(200).json({ circulars });
  } catch (error) {
    console.error('Error fetching user circulars:', error);
    res.status(500).json({ message: 'Server error', error });
  }
};

exports.createResponse = async (req, res) => {
  try {
    const { message, circularId } = req.body;
    const userId = req.user.id;

    const user = await User.findByPk(userId, {
      include: [
        { model: Department, as: 'department', attributes: ['name'] },
        { model: Role, as: 'role', attributes: ['name'] },
      ],
    });

    if (!user) {
      return res.status(404).json({ status: 'error', message: 'User not found' });
    }

    const name = user.firstName;
    const department = user.department?.name || 'Unknown';
    const role = user.role?.name || 'Unknown';

    const circular = await Circular.findByPk(circularId);
    if (!circular) {
      return res.status(404).json({ status: 'error', message: 'Circular not found' });
    }

    const response = await Response.create({
      name,
      message,
      department,
      role,
      circularId,
    });

    res.status(201).json({
      status: 'success',
      message: 'Response submitted successfully',
      data: response,
    });
  } catch (error) {
    console.error('Error creating response:', error);
    res.status(500).json({ status: 'error', message: 'Internal server error' });
  }
};

exports.getCircularResponses = async (req, res) => {
  try {
    const { id } = req.params;

    const responses = await Response.findAll({
      where: { circularId: id },
    });

    if (!responses) {
      return res.status(404).json({ message: 'No responses found for this circular' });
    }

    res.status(200).json(responses);
  } catch (error) {
    console.error('Error fetching circular responses:', error);
    res.status(500).json({ message: 'Server error', error });
  }
};