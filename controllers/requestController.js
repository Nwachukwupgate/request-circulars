const Request = require('../models/Request');
const User = require('../models/User');
const Department = require('../models/Department');
const Role = require('../models/Role');
const cloudinary = require('cloudinary').v2;
const { decode } = require('base64-arraybuffer');
const { Op } = require('sequelize');
const moment = require('moment');



exports.createRequest = async (req, res) => {
  try {
    const { itemName, itemDescription, amount, dateNeeded, image } = req.body;
    const userId = req.user.id;
    let imageUrl = null;

    // If an image is provided, decode and upload it
    if (image) {
      const arrayBuffer = decode(image.split(',')[1]);
      const imageBuffer = Buffer.from(arrayBuffer);

      const uploadImage = () =>
        new Promise((resolve, reject) => {
          const uploadStream = cloudinary.uploader.upload_stream(
            { folder: 'gmh' },
            (error, result) => {
              if (error) {
                return reject(error);
              }
              resolve(result.secure_url);
            }
          );
          uploadStream.end(imageBuffer);
        });

      imageUrl = await uploadImage();
    }

    // Fetch user details to include departmentId and roleId in the request
    const user = await User.findByPk(userId, {
      attributes: ['departmentId', 'roleId']
    });

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Create a new request with or without the image URL
    const request = await Request.create({
      itemName,
      itemDescription,
      amount,
      dateNeeded,
      imageUrl, // This will be null if no image was provided
      userId,
      departmentId: user.departmentId,
      roleId: user.roleId,
    });

    res.status(201).json({ request, message: 'Request made' });
  } catch (err) {
    console.error('Error in createRequest:', err);
    res.status(500).json({ error: err.message });
  }
};

exports.getAllRequests = async (req, res) => {
  try {
    const user = req.user;
    console.log("user role here", user);
    
    // Extract filter, startDate, and endDate from request query
    const { filter, startDate, endDate } = req.query;

    let requests;
    let whereCondition = {}; // Default is an empty condition, which means no filter

    // Determine the date filter
    if (filter === 'today') {
      whereCondition.createdAt = {
        [Op.gte]: moment().startOf('day').toDate(),
        [Op.lt]: moment().endOf('day').toDate(),
      };
    } else if (filter === 'yesterday') {
      whereCondition.createdAt = {
        [Op.gte]: moment().subtract(1, 'days').startOf('day').toDate(),
        [Op.lt]: moment().subtract(1, 'days').endOf('day').toDate(),
      };
    } else if (filter === 'dateRange' && startDate && endDate) {
      whereCondition.createdAt = {
        [Op.gte]: moment(startDate).startOf('day').toDate(),
        [Op.lte]: moment(endDate).endOf('day').toDate(),
      };
    }

    // Role-based request filtering logic
    if ([11, 4, 3, 12].includes(user.roleId)) {
      requests = await Request.findAll({
        where: whereCondition,
        include: [
          { model: User, as: 'user', attributes: ['firstName', 'surname', 'email'] },
          { model: Department, as: 'requestDepartment', attributes: ['name'] },
          { model: Role, as: 'role', attributes: ['name'] },
        ],
      });
    } else if (user.roleId === 10) {
      requests = await Request.findAll({
        where: { ...whereCondition, departmentId: user.departmentId },
        include: [
          { model: User, as: 'user', attributes: ['firstName', 'surname', 'email'] },
          { model: Department, as: 'requestDepartment', attributes: ['name'] },
          { model: Role, as: 'role', attributes: ['name'] },
        ],
      });
    } else if (['staff', 'contract'].includes(user.employeeType)) {
      requests = await Request.findAll({
        where: { ...whereCondition, userId: user.id },
        include: [
          { model: User, as: 'user', attributes: ['firstName', 'surname', 'email'] },
          { model: Department, as: 'requestDepartment', attributes: ['name'] },
          { model: Role, as: 'role', attributes: ['name'] },
        ],
      });
    } else {
      return res.status(403).json({ message: 'Access forbidden' });
    }

    res.status(200).json(requests);
  } catch (error) {
    console.error('Error in getAllRequests:', error);
    res.status(500).json({ message: 'Server error', error });
  }
};

exports.getRequestById = async (req, res) => {
  const { id } = req.params;
  console.log("id", id);
  
  try {
    const request = await Request.findByPk(id, {
      include: [
        { model: User, as: 'user', attributes: ['firstName', 'surname', 'email'] },
        { model: Department, as: 'requestDepartment', attributes: ['name'] },
        { model: Role, as: 'role', attributes: ['name'] },
      ]
    });
    if (!request) {
      return res.status(404).json({ message: 'Request not found' });
    }
    res.status(200).json(request);
  } catch (error) {
    console.error('Error in getRequestById:', error);
    res.status(500).json({ message: 'Server error', error });
  }
};

exports.updateRequestStatus = async (req, res) => {
  const { id } = req.params;
  const { status, comment } = req.body;
  const validStatuses = ['pending', 'approved', 'rejected', 'paid'];

  if (!validStatuses.includes(status)) {
    return res.status(400).json({ message: 'Invalid status value' });
  }

  try {
    const request = await Request.findByPk(id);
    if (!request) {
      return res.status(404).json({ message: 'Request not found' });
    }

    const user = req.user;
    console.log("user.roleId", user.roleId);
    
    // Handle HOD-level approval
    if (user.roleId === 10) {
      if (request.departmentId !== user.departmentId) {
        return res.status(403).json({ message: 'Access forbidden: Not authorized to approve/reject this request' });
      }
      
      // Save the HOD approval and comment, then exit
      request.hodApprovalStatus = status;
      request.comment = `${comment} by HOD`;
      await request.save();

      return res.status(200).json(request);
    }

    if ([3, 4, 11].includes(user.roleId)) {
      request.status = status;
      if(user.roleId === 3) {
        request.comment = `${comment} by MD`;
        request.finalStatus = 'approved'
        request.mdApprovalStatus = status;
      }else if(user.roleId === 4) {
        request.comment = `${comment} by COO`
        request.cooApprovalStatus = status;
      }else{
        request.comment = `${comment} by CFO`
        request.cfoApprovalStatus = status;
      }
      // if(user.roleId === 4) {
      //   request.comment = `${comment} by COO`
      //   request.cooApprovalStatus = status;
      // }
      // if(user.roleId === 11) {
      //   request.comment = `${comment} by CFO`
      //   request.cfoApprovalStatus = status;
      // }
      await request.save();
    } else {
      return res.status(403).json({ message: 'Access forbidden' });
    }

    if (status === 'approved' && user.roleId === 3) {
      request.status = 'approved';
      await request.save();
    } else if (status === 'rejected' && user.roleId === 3) {
      request.status = 'rejected';
      await request.save();
    }

    if (user.roleId === 12) {
      request.accountStatus = status;
      request.comment = `${comment} by Account HOD`
      await request.save();
    } else{
      return res.status(403).json({ message: 'Access forbidden: Not authorized to approve/reject this request' });
    }

    res.status(200).json(request);
  } catch (error) {
    console.error('Error updating request status:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

exports.deleteRequest = async (req, res) => {
  const { id } = req.params;

  try {
    const request = await Request.findByPk(id);
    if (!request) {
      return res.status(404).json({ message: 'Request not found' });
    }

    await request.destroy();
    res.status(200).json({ message: 'Request deleted successfully' });
  } catch (error) {
    console.error('Error deleting request:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};
