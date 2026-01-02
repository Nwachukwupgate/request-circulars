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
      target = selectedDepartments;
      targetUsers = await User.findAll({ where: { departmentId: selectedDepartments } });
    } else if (targetType === 'role') {
      target = selectedRoles;
      targetUsers = await User.findAll({ where: { roleId: selectedRoles } });
    } else if (targetType === 'individual') {
      target = selectedUsers;
      targetUsers = await User.findAll({ where: { id: selectedUsers } });
    } else if (targetType === 'company') {
      target = null;
      targetUsers = await User.findAll();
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
    const circulars = await Circular.findAll();
    res.status(200).json(circulars);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error });
  }
};

exports.getCircularById = async (req, res) => {
  const { id } = req.params;

  try {
    const circular = await Circular.findByPk(id);
    if (!circular) {
      return res.status(404).json({ message: 'Circular not found' });
    }
    res.status(200).json(circular);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error });
  }
};

exports.deleteCircular = async (req, res) => {
  const { id } = req.params;

  try {
    const circular = await Circular.findByPk(id);
    if (!circular) {
      return res.status(404).json({ message: 'Circular not found' });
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

    const user = await User.findByPk(userId, {
      attributes: ['id', 'departmentId', 'roleId']
    });

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    const whereClause = {
      [Op.or]: [
        { targetType: 'company' }, // for all users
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