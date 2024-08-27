const Request = require('../models/Request');
const cloudinary = require('../config/cloudinaryConfig');
const User = require('../models/User')
const Department = require('../models/Department')

exports.createRequest = async (req, res) => {
  const { itemName, itemDescription, amount, dateNeeded } = req.body;
  const userId = req.user.id;

  try {
    let imageUrl = null;

    if (req.file) {
      const result = await cloudinary.uploader.upload(req.file.path);
      imageUrl = result.secure_url;
    }

    const request = await Request.create({
      itemName,
      itemDescription,
      amount,
      dateNeeded,
      imageUrl,
      userId
    });

    res.status(201).json(request);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error });
  }
};

exports.getAllRequests = async (req, res) => {
  try {
    const user = req.user; // Assuming user information is available in req.user

    let requests;

    if (user.role === 'cfo' || user.role === 'coo' || user.role === 'md'|| user.role === 'account hod') {
      // CFO, COO, MD see all requests
      requests = await Request.findAll({
        include: [User]
      });
    } else if (user.role === 'hod') {
      // HOD sees all requests in their department
      const department = await Department.findByPk(user.departmentId);
      requests = await Request.findAll({
        where: { departmentId: department.id },
        include: [User]
      });
    } else if (user.employeeType === 'staff' || 'contract') {
      // Employee sees only their own requests
      requests = await Request.findAll({
        where: { userId: user.id },
        include: [User]
      });
    } else {
      return res.status(403).json({ message: 'Access forbidden' });
    }

    res.status(200).json(requests);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error });
  }
};

exports.getRequestById = async (req, res) => {
  const { id } = req.params;

  try {
    const request = await Request.findByPk(id);
    if (!request) {
      return res.status(404).json({ message: 'Request not found' });
    }
    res.status(200).json(request);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error });
  }
};

exports.updateRequestStatus = async (req, res) => {
  const { id } = req.params;
  const { status } = req.body;

  // Validate the status (assuming possible statuses are 'pending', 'approved', 'rejected')
  const validStatuses = ['pending', 'approved', 'rejected'];
  if (!validStatuses.includes(status)) {
    return res.status(400).json({ message: 'Invalid status value' });
  }

  try {
    const request = await Request.findByPk(id);
    if (!request) {
      return res.status(404).json({ message: 'Request not found' });
    }

    request.status = status;
    await request.save();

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
    res.status(500).json({ message: 'Server error', error });
  }
};
