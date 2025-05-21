const Request = require('../models/Request');
const User = require('../models/User');
const Department = require('../models/Department');
const Role = require('../models/Role');
const cloudinary = require('cloudinary').v2;
const { decode } = require('base64-arraybuffer');
const { Op } = require('sequelize');
const moment = require('moment');
const transporter = require('../config/emailConfig');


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
      imageUrl,
      userId,
      departmentId: user.departmentId,
      roleId: user.roleId,
    });

    const hod = await User.findOne({
      attributes: ['email'],
      include: [
        {
          model: Role,
          as: 'role',
          attributes: ['name'],
          where: {
            name: 'HOD',
          },
        },
      ],
      where: { departmentId: user.departmentId },
    });

    if (hod) {
      console.log("HOD email found:", hod.email);
      const mailOptions = {
        from: 'demorequest@zohomail.com',
        to: hod.email,
        subject: 'New Request Created',
        html: `
          <p>A new request has been created by ${req.user.firstName} ${req.user.surname}.</p>
          <p><strong>Item Name:</strong> ${itemName}</p>
          <p><strong>Description:</strong> ${itemDescription}</p>
          <p><strong>Amount:</strong> ${amount}</p>
          <p><strong>Date Needed:</strong> ${dateNeeded}</p>
          <p>Please review and take appropriate action on the request.</p>
          <p>Thanks for using this app. GMH Loves.</p>
        `,
      };

      await transporter.sendMail(mailOptions);
    }

    res.status(201).json({ request, message: 'Request made' });
  } catch (err) {
    console.error('Error in createRequest:', err);
    res.status(500).json({ error: err.message });
  }
};

exports.getAllRequests = async (req, res) => {
  try {
    const user = req.user;
    // console.log("user role here", user);
    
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
        order: [['createdAt', 'DESC']],
      });
    } else if (user.roleId === 10) {
      requests = await Request.findAll({
        where: { ...whereCondition, departmentId: user.departmentId },
        include: [
          { model: User, as: 'user', attributes: ['firstName', 'surname', 'email'] },
          { model: Department, as: 'requestDepartment', attributes: ['name'] },
          { model: Role, as: 'role', attributes: ['name'] },
        ],
        order: [['createdAt', 'DESC']],
      });
    } else if (['staff', 'contract'].includes(user.employeeType)) {
      requests = await Request.findAll({
        where: { ...whereCondition, userId: user.id },
        include: [
          { model: User, as: 'user', attributes: ['firstName', 'surname', 'email'] },
          { model: Department, as: 'requestDepartment', attributes: ['name'] },
          { model: Role, as: 'role', attributes: ['name'] },
        ],
        order: [['createdAt', 'DESC']],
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
    const {userId, itemName} = request;
    console.log("userId", userId);

    const getExecutiveAndHodEmails = async (departmentId) => {
      try {
        const executivesEmails = await User.findAll({
          attributes: ['email'], 
          include: [
            {
              model: Role,
              as: 'role', 
              attributes: ['name'],
              where: {
                name: {
                  [Op.in]: ['COO', 'CFO', 'MD', 'Account HOD'],
                },
              },
            },
          ],
        });
    
        const hodEmail = await User.findOne({
          attributes: ['email'],
          include: [
            {
              model: Role,
              as: 'role',
              attributes: ['name'],
              where: {
                name: 'HOD',
              },
            },
          ],
          where: { departmentId },
        });
    
        const emailsWithLabels = executivesEmails.map(user => ({
          email: user.email,
          role: user.role.name, 
        }));
    
        if (hodEmail) {
          emailsWithLabels.push({
            email: hodEmail.email,
            role: 'HOD', // Add the HOD email with role
          });
        }
    
        return emailsWithLabels;
      } catch (error) {
        console.error('Error fetching emails:', error);
        throw error;
      }
    };
    
    const getEmails = async (departmentId) => {
      try {
        const emails = await getExecutiveAndHodEmails(departmentId);
        
        const mdEmail = emails.find(user => user.role === "MD")?.email;
        const cooEmail = emails.find(user => user.role === "COO")?.email;
        const cfoEmail = emails.find(user => user.role === "CFO")?.email;
        const accountHodEmail = emails.find(user => user.role === "Account HOD")?.email;
        const hodEmail = emails.find(user => user.role === "HOD")?.email;
    
        console.log({ mdEmail, cooEmail, cfoEmail, accountHodEmail, hodEmail });
        return { mdEmail, cooEmail, cfoEmail, accountHodEmail, hodEmail };
      } catch (error) {
        console.error("Error retrieving emails: ", error);
      }
    };
       
    const requestee = await User.findByPk(userId, {
      attributes: ['id', 'firstName', 'surname', 'email', 'employeeType']
    });

    const {email: msgEmail} = requestee;

    const user = req.user;

    const emails = await getEmails(request.departmentId);

    // Log the CFO email
    console.log("CFO Email:", emails.cfoEmail);
    

    // Handle HOD-level approval
    if (user.roleId === 10) {
      if (request.departmentId !== user.departmentId) {
        return res.status(403).json({ message: 'Access forbidden: Not authorized to approve/reject this request' });
      }
      
      // Save the HOD approval and comment, then exit
      request.hodApprovalStatus = status;
      request.comment = `${comment} by HOD`;
      await request.save();

      const mailOptions = {
        from: 'demorequest@zohomail.com',
        to: msgEmail,
        subject: 'Request Status',
        html: `
          <p>Your request for ${itemName} has been ${status} by your HOD. With this Comment: &#39; ${comment} &#39;.</p>
          <p>Thanks for using this app, See you on your next request. GMH Loves.</p>
        `,
      };

      const mailCFO = {
        from: 'demorequest@zohomail.com',
        to: emails.cfoEmail,
        subject: 'Request Action Needed',
        cc: emails.cooEmail,
        html: `
          <p>The request for ${itemName} has been ${status} by the departmental HOD. With this Comment: &#39; ${comment} &#39;. Please review the request on the platform and take action.</p>
          <p>Thanks for using this app. GMH Loves.</p>
        `,
      };

      await transporter.sendMail(mailOptions);

      if(request.hodApprovalStatus === "approved") {
        await transporter.sendMail(mailCFO);
      }

      return res.status(200).json(request);
    }

    else if ([3, 4, 11].includes(user.roleId)) {
      request.status = status;
      if(user.roleId === 3) {
        request.comment = `${comment} by MD`;
        request.finalStatus = status
        request.mdApprovalStatus = status;
        request.status = status;
        await request.save();

        if (status === 'rejected') {
          request.status = 'rejected';
          await request.save();
        }

        const mailOptions = {
          from: 'demorequest@zohomail.com',
          to: msgEmail,
          subject: 'Request Status',
          html: `
            <p>Your request for ${itemName} have been ${status} by the MD. With this Comment &#39; ${comment} &#39; .</p>
            <p>Thanks for using this app, See you on your next request. GMH Loves.</p>
          `,
        };

        const mailAccount = {
          from: 'demorequest@zohomail.com',
          to: emails.accountHodEmail,
          subject: 'Request Action Needed',
          html: `
            <p>The request for ${itemName} has been ${status} by the MD. With this Comment: &#39; ${comment} &#39;. Please review the request on the platform and take action.</p>
            <p>Thanks for using this app. GMH Loves.</p>
          `,
        };
  
        await transporter.sendMail(mailOptions);

        if(request.mdApprovalStatus === "approved") {
          await transporter.sendMail(mailAccount);
        }
      }else if(user.roleId === 4) {
        request.comment = `${comment} by COO`
        request.cooApprovalStatus = status;

        const mailOptions = {
          from: 'demorequest@zohomail.com',
          to: msgEmail,
          subject: 'Request Status',
          html: `
            <p>Your request for ${itemName} have been ${status} by the COO. With this Comment &#39; ${comment} &#39; .</p>
            <p>Thanks for using this app, See you on your next request. GMH Loves.</p>
          `,
        };

        const mailMD = {
          from: 'demorequest@zohomail.com',
          to: emails.mdEmail,
          subject: 'Request Action Needed',
          html: `
            <p>The request for ${itemName} has been ${status} by the COO. With this Comment: &#39; ${comment} &#39;. Please review the request on the platform and take action.</p>
            <p>Thanks for using this app. GMH Loves.</p>
          `,
        };
  
        await transporter.sendMail(mailOptions);

        if(request.cooApprovalStatus === "approved") {
          await transporter.sendMail(mailMD);
        }
      }else{
        request.comment = `${comment} by CFO`
        request.cfoApprovalStatus = status;

        const mailOptions = {
          from: 'demorequest@zohomail.com',
          to: msgEmail,
          subject: 'Request Status',
          html: `
            <p>Your request for ${itemName} have been ${status} by the CFO. With this Comment &#39; ${comment} &#39; .</p>
            <p>Thanks for using this app, See you on your next request. GMH Loves.</p>
          `,
        };

        const mailCOO = {
          from: 'demorequest@zohomail.com',
          to: emails.cooEmail,
          subject: 'Request Action Needed',
          html: `
            <p>The request for ${itemName} has been ${status} by the CFO. With this Comment: &#39; ${comment} &#39;. Please review the request on the platform and take action.</p>
            <p>Thanks for using this app. GMH Loves.</p>
          `,
        };
  
        await transporter.sendMail(mailOptions);

        if(request.cfoApprovalStatus === "approved") {
          await transporter.sendMail(mailCOO);
        }
      }
      await request.save();
    } 
   else if (user.roleId === 12) {
      request.accountStatus = status;
      request.comment = `${comment} by Account HOD`
      await request.save();

      const mailOptions = {
        from: 'demorequest@zohomail.com',
        to: msgEmail,
        subject: 'Request Status',
        html: `
          <p>Your request for ${itemName} have been ${status} by the Account HOD. With this Comment &#39; ${comment} &#39; .</p>
          <p>Thanks for using this app, See you on your next request. GMH Loves.</p>
        `,
      };

      const mailAll = {
        from: 'demorequest@zohomail.com',
        to: emails.hodEmail,
        cc: [emails.mdEmail, emails.cooEmail, emails.cfoEmail, emails.accountHodEmail],
        subject: 'Request Action Needed',
        html: `
          <p>The request for ${itemName} has been ${status} by the HOD of Account. With this Comment: &#39; ${comment} &#39;. This request is now Closed.</p>
          <p>Thanks for using this app. GMH Loves.</p>
        `,
      };

      await transporter.sendMail(mailOptions);
      if(request.accountStatus === "paid") {
        await transporter.sendMail(mailAll);
      }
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
