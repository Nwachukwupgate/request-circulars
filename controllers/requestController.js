const Request = require('../models/Request');
const User = require('../models/User');
const Department = require('../models/Department');
const Role = require('../models/Role');
const RequestApprover = require('../models/RequestApprover');
const Notification = require('../models/Notification');
const cloudinary = require('cloudinary').v2;
const { decode } = require('base64-arraybuffer');
const { Op } = require('sequelize');
const moment = require('moment');
const transporter = require('../config/emailConfig');
const generateRequestEmail = require('../views/emails/requestNotificationTemplate')

const parseDate = (date) => {
  return date ? new Date(date) : null;
};


// exports.createRequest = async (req, res) => {
//   try {
//     const { itemName, itemDescription, amount, dateNeeded, image } = req.body;
//     const userId = req.user.id;
//     let imageUrl = null;

//     // If an image is provided, decode and upload it
//     if (image) {
//       const arrayBuffer = decode(image.split(',')[1]);
//       const imageBuffer = Buffer.from(arrayBuffer);

//       const uploadImage = () =>
//         new Promise((resolve, reject) => {
//           const uploadStream = cloudinary.uploader.upload_stream(
//             { folder: 'gmh' },
//             (error, result) => {
//               if (error) {
//                 return reject(error);
//               }
//               resolve(result.secure_url);
//             }
//           );
//           uploadStream.end(imageBuffer);
//         });

//       imageUrl = await uploadImage();
//     }

//     // Fetch user details to include departmentId and roleId in the request
//     const user = await User.findByPk(userId, {
//       attributes: ['departmentId', 'roleId']
//     });

//     if (!user) {
//       return res.status(404).json({ error: 'User not found' });
//     }

//     // Create a new request with or without the image URL
//     const request = await Request.create({
//       itemName,
//       itemDescription,
//       amount,
//       dateNeeded,
//       imageUrl,
//       userId,
//       departmentId: user.departmentId,
//       roleId: user.roleId,
//     });

//     const hod = await User.findOne({
//       attributes: ['email'],
//       include: [
//         {
//           model: Role,
//           as: 'role',
//           attributes: ['name'],
//           where: {
//             name: 'HOD',
//           },
//         },
//       ],
//       where: { departmentId: user.departmentId },
//     });

//     if (hod) {
//       console.log("HOD email found:", hod.email);
//       const mailOptions = {
//         from: 'demorequest@zohomail.com',
//         to: hod.email,
//         subject: 'New Request Created',
//         html: `
//           <p>A new request has been created by ${req.user.firstName} ${req.user.surname}.</p>
//           <p><strong>Item Name:</strong> ${itemName}</p>
//           <p><strong>Description:</strong> ${itemDescription}</p>
//           <p><strong>Amount:</strong> ${amount}</p>
//           <p><strong>Date Needed:</strong> ${dateNeeded}</p>
//           <p>Please review and take appropriate action on the request.</p>
//           <p>Thanks for using this app. Internalops Pro Loves.</p>
//         `,
//       };

//       await transporter.sendMail(mailOptions);
//     }

//     res.status(201).json({ request, message: 'Request made' });
//   } catch (err) {
//     console.error('Error in createRequest:', err);
//     res.status(500).json({ error: err.message });
//   }
// };

exports.createRequest = async (req, res) => {
  try {
    const {
      requestType,
      title,
      description,
      dateNeeded,
      attachment,
      amount,
      vendor,
      paymentMethod,
      supportingDocuments,
      issueTitle,
      urgencyLevel,
      deviceName,
      location,
      requestedItem,
      employeeName,
      leaveType,
      startDate,
      endDate,
      reason,
      supervisorName,
      itemName,
      quantity,
      preferredVendor,
      expectedDeliveryDate,
      justification,
      requestTitle,
      department,
      approvers
    } = req.body;

    const userId = req.user.id;

    // Get user info
    const user = await User.findByPk(userId, {
      attributes: ['departmentId', 'roleId'],
    });

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Handle attachment (if image base64 is sent)
    let attachmentUrl = null;
    if (attachment) {
      const arrayBuffer = decode(attachment.split(',')[1]);
      const buffer = Buffer.from(arrayBuffer);

      attachmentUrl = await new Promise((resolve, reject) => {
        const uploadStream = cloudinary.uploader.upload_stream(
          { folder: 'gmh' },
          (error, result) => {
            if (error) return reject(error);
            resolve(result.secure_url);
          }
        );
        uploadStream.end(buffer);
      });
    }

    const safeAmount = amount === '' ? null : parseFloat(amount);
    const safeQuantity = quantity === '' ? null : parseInt(quantity);
    const parsedQuantity = parseInt(quantity);

    // Build request payload based on requestType
    const requestPayload = {
      requestType,
      title,
      description,
      dateNeeded: parseDate(dateNeeded),
      attachment: attachmentUrl,
      amount: safeAmount,
      vendor,
      paymentMethod,
      supportingDocuments,
      issueTitle,
      urgencyLevel: urgencyLevel ? urgencyLevel.toLowerCase() : null,
      deviceName,
      location,
      requestedItem,
      employeeName,
      leaveType,
      startDate: parseDate(startDate),
      endDate: parseDate(endDate),
      reason,
      supervisorName,
      itemName,
      quantity: Number.isNaN(parsedQuantity) ? null : parsedQuantity,
      preferredVendor,
      expectedDeliveryDate: parseDate(expectedDeliveryDate),
      justification,
      requestTitle,
      department,
      userId,
      departmentId: user.departmentId,
      roleId: user.roleId,
    };

    // Create the request
    const request = await Request.create(requestPayload);

    // Create first approver: HOD of requester's department
    // const hod = await User.findOne({
    //   attributes: ['id', 'email'],
    //   where: { departmentId: user.departmentId },
    //   include: [{
    //     model: Role,
    //     as: 'role',
    //     where: { name: 'HOD' }
    //   }]
    // });

    // if (hod) {
    //   await RequestApprover.create({
    //     requestId: request.id,
    //     roleId: hod.roleId,
    //     approvalStatus: 'pending'
    //   });

    if (approvers && Array.isArray(approvers)) {
      for (let i = 0; i < approvers.length; i++) {
        await RequestApprover.create({
          requestId: request.id,
          roleId: approvers[i].roleId,
          approvalStatus: 'pending',
          userId: approvers[i].userId,
        });

        // Notify the first approver only
        if (i === 0) {
          const roleUser = await User.findOne({
            where: { id: approvers[i].id },
          });

          if (roleUser) {
            const emailHtml = generateRequestEmail({
              requestType,
              createdBy: req.user.fullName || req.user.email,
              fields: {
                ...(title && { Title: title }),
                ...(requestTitle && { 'Request Title': requestTitle }),
                ...(issueTitle && { 'Issue': issueTitle }),
                ...(description && { Description: description }),
                ...(amount && { Amount: `₦${parseFloat(amount).toFixed(2)}` }),
                ...(vendor && { Vendor: vendor }),
                ...(paymentMethod && { 'Payment Method': paymentMethod }),
                ...(urgencyLevel && { 'Urgency': urgencyLevel }),
                ...(deviceName && { 'Device': deviceName }),
                ...(location && { Location: location }),
                ...(requestedItem && { 'Requested Item': requestedItem }),
                ...(leaveType && { 'Leave Type': leaveType }),
                ...(startDate && { 'Start Date': startDate }),
                ...(endDate && { 'End Date': endDate }),
                ...(reason && { Reason: reason }),
                ...(supervisorName && { Supervisor: supervisorName }),
                ...(itemName && { 'Item Name': itemName }),
                ...(quantity && { Quantity: quantity }),
                ...(preferredVendor && { 'Preferred Vendor': preferredVendor }),
                ...(expectedDeliveryDate && { 'Expected Delivery': expectedDeliveryDate }),
                ...(justification && { Justification: justification }),
                ...(department && { Department: department }),
                ...(dateNeeded && { 'Date Needed': dateNeeded }),
              },
            });

            await transporter.sendMail({
              from: 'demorequest@zohomail.com',
              to: roleUser.email,
              subject: 'New Request Awaiting Your Approval',
              html: emailHtml,
            });
          }
        }
      }
    }

    return res.status(201).json({ message: 'Request submitted successfully' });
  } catch (error) {
    console.error('Error creating request:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
};

// exports.getAllRequests = async (req, res) => {
//   try {
//     const user = req.user;
//     // console.log("user role here", user);
    
//     // Extract filter, startDate, and endDate from request query
//     const { filter, startDate, endDate } = req.query;

//     let requests;
//     let whereCondition = {}; // Default is an empty condition, which means no filter

//     // Determine the date filter
//     if (filter === 'today') {
//       whereCondition.createdAt = {
//         [Op.gte]: moment().startOf('day').toDate(),
//         [Op.lt]: moment().endOf('day').toDate(),
//       };
//     } else if (filter === 'yesterday') {
//       whereCondition.createdAt = {
//         [Op.gte]: moment().subtract(1, 'days').startOf('day').toDate(),
//         [Op.lt]: moment().subtract(1, 'days').endOf('day').toDate(),
//       };
//     } else if (filter === 'dateRange' && startDate && endDate) {
//       whereCondition.createdAt = {
//         [Op.gte]: moment(startDate).startOf('day').toDate(),
//         [Op.lte]: moment(endDate).endOf('day').toDate(),
//       };
//     }

//     // Role-based request filtering logic
//     if ([11, 4, 3, 12].includes(user.roleId)) {
//       requests = await Request.findAll({
//         where: whereCondition,
//         include: [
//           { model: User, as: 'user', attributes: ['firstName', 'surname', 'email'] },
//           { model: Department, as: 'requestDepartment', attributes: ['name'] },
//           { model: Role, as: 'role', attributes: ['name'] },
//         ],
//         order: [['createdAt', 'DESC']],
//       });
//     } else if (user.roleId === 10) {
//       requests = await Request.findAll({
//         where: { ...whereCondition, departmentId: user.departmentId },
//         include: [
//           { model: User, as: 'user', attributes: ['firstName', 'surname', 'email'] },
//           { model: Department, as: 'requestDepartment', attributes: ['name'] },
//           { model: Role, as: 'role', attributes: ['name'] },
//         ],
//         order: [['createdAt', 'DESC']],
//       });
//     } else if (['staff', 'contract'].includes(user.employeeType)) {
//       requests = await Request.findAll({
//         where: { ...whereCondition, userId: user.id },
//         include: [
//           { model: User, as: 'user', attributes: ['firstName', 'surname', 'email'] },
//           { model: Department, as: 'requestDepartment', attributes: ['name'] },
//           { model: Role, as: 'role', attributes: ['name'] },
//         ],
//         order: [['createdAt', 'DESC']],
//       });
//     } else {
//       return res.status(403).json({ message: 'Access forbidden' });
//     }

//     res.status(200).json(requests);
//   } catch (error) {
//     console.error('Error in getAllRequests:', error);
//     res.status(500).json({ message: 'Server error', error });
//   }
// };

exports.getAllRequests = async (req, res) => {
  try {
    const user = req.user;
    const companyId = user?.companyId;
    const { filter, startDate, endDate, requestType } = req.query;

    if (!companyId) {
      return res.status(403).json({ message: 'Company context required' });
    }

    // Get all users in the company to filter requests
    const companyUsers = await User.findAll({
      where: { companyId },
      attributes: ['id']
    });
    const companyUserIds = companyUsers.map(u => u.id);

    let whereCondition = {
      userId: { [Op.in]: companyUserIds } // Only requests from company users
    };

    // Date-based filter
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

    // Request type filter
    if (requestType) {
      whereCondition.requestType = requestType;
    }

    // Fetch all relevant requests
    let requests = await Request.findAll({
      where: whereCondition,
      include: [
        {
          model: User,
          as: 'user',
          attributes: ['id', 'firstName', 'surname', 'email'],
          where: { companyId },
          required: true
        },
        {
          model: Department,
          as: 'requestDepartment',
          attributes: ['name'],
          where: { companyId },
          required: false
        },
        {
          model: Role,
          as: 'role',
          attributes: ['name'],
          where: { companyId },
          required: false
        },
        {
          model: RequestApprover,
          as: 'approvers',
          include: [
            {
              model: Role,
              attributes: ['id', 'name'],
              where: { companyId },
              required: false
            },
            {
              model: User,
              as: 'user',
              attributes: ['id', 'firstName', 'surname', 'email'],
              where: { companyId },
              required: false
            }
          ]
        }
      ],
      order: [['createdAt', 'DESC']],
    });

    // Filter based on whether user is requester or part of approvers
    requests = requests.filter((request) => {
      if (request.userId === user.id) return true;

      const approvers = request.approvers || [];
      return approvers.some((approver) => approver.userId === user.id);
    });

    return res.status(200).json(requests);
  } catch (error) {
    console.error('Error in getAllRequests:', error);
    return res.status(500).json({ message: 'Server error', error });
  }
};

// exports.getRequestById = async (req, res) => {
//   const { id } = req.params;
//   console.log("id", id);
  
//   try {
//     const request = await Request.findByPk(id, {
//       include: [
//         { model: User, as: 'user', attributes: ['firstName', 'surname', 'email'] },
//         { model: Department, as: 'requestDepartment', attributes: ['name'] },
//         { model: Role, as: 'role', attributes: ['name'] },
//       ]
//     });
//     if (!request) {
//       return res.status(404).json({ message: 'Request not found' });
//     }
//     res.status(200).json(request);
//   } catch (error) {
//     console.error('Error in getRequestById:', error);
//     res.status(500).json({ message: 'Server error', error });
//   }
// };

exports.getRequestById = async (req, res) => {
  const { id } = req.params;
  const user = req.user;
  const companyId = user?.companyId;

  if (!companyId) {
    return res.status(403).json({ message: 'Company context required' });
  }

  try {
    // First verify the request belongs to a user in the same company
    const request = await Request.findByPk(id, {
      include: [
        {
          model: User,
          as: 'user',
          attributes: ['id', 'firstName', 'surname', 'email', 'companyId'],
          required: true
        },
        {
          model: Department,
          as: 'requestDepartment',
          attributes: ['name']
        },
        {
          model: Role,
          as: 'role',
          attributes: ['name']
        },
        {
          model: RequestApprover,
          as: 'approvers',
          include: [
            {
              model: Role,
              attributes: ['id', 'name']
            },
            {
              model: User,
              as: 'user',
              attributes: ['id', 'firstName', 'surname', 'email', 'companyId']
            }
          ]
        }
      ]
    });

    if (!request) {
      return res.status(404).json({ message: 'Request not found' });
    }

    // Verify request belongs to the same company
    if (request.user.companyId !== companyId) {
      return res.status(403).json({ message: 'Forbidden: This request does not belong to your company.' });
    }

    // Authorization check: requester or approver
    const isOwner = request.userId === user.id;
    const isApprover = (request.approvers || []).some(
      (approver) => approver.userId === user.id && approver.user?.companyId === companyId
    );

    if (!isOwner && !isApprover) {
      return res.status(403).json({ message: 'Forbidden: You do not have access to this request.' });
    }

    return res.status(200).json(request);
  } catch (error) {
    console.error('Error in getRequestById:', error);
    return res.status(500).json({ message: 'Server error', error });
  }
};


// exports.updateRequestStatus = async (req, res) => {
//   const { id } = req.params;
//   const { status, comment } = req.body;
//   const validStatuses = ['pending', 'approved', 'rejected', 'paid'];

//   if (!validStatuses.includes(status)) {
//     return res.status(400).json({ message: 'Invalid status value' });
//   }

//   try {
//     const request = await Request.findByPk(id);
//     if (!request) {
//       return res.status(404).json({ message: 'Request not found' });
//     }
//     const {userId, itemName} = request;
//     console.log("userId", userId);

//     const getExecutiveAndHodEmails = async (departmentId) => {
//       try {
//         const executivesEmails = await User.findAll({
//           attributes: ['email'], 
//           include: [
//             {
//               model: Role,
//               as: 'role', 
//               attributes: ['name'],
//               where: {
//                 name: {
//                   [Op.in]: ['COO', 'CFO', 'MD', 'Account HOD'],
//                 },
//               },
//             },
//           ],
//         });
    
//         const hodEmail = await User.findOne({
//           attributes: ['email'],
//           include: [
//             {
//               model: Role,
//               as: 'role',
//               attributes: ['name'],
//               where: {
//                 name: 'HOD',
//               },
//             },
//           ],
//           where: { departmentId },
//         });
    
//         const emailsWithLabels = executivesEmails.map(user => ({
//           email: user.email,
//           role: user.role.name, 
//         }));
    
//         if (hodEmail) {
//           emailsWithLabels.push({
//             email: hodEmail.email,
//             role: 'HOD', // Add the HOD email with role
//           });
//         }
    
//         return emailsWithLabels;
//       } catch (error) {
//         console.error('Error fetching emails:', error);
//         throw error;
//       }
//     };
    
//     const getEmails = async (departmentId) => {
//       try {
//         const emails = await getExecutiveAndHodEmails(departmentId);
        
//         const mdEmail = emails.find(user => user.role === "MD")?.email;
//         const cooEmail = emails.find(user => user.role === "COO")?.email;
//         const cfoEmail = emails.find(user => user.role === "CFO")?.email;
//         const accountHodEmail = emails.find(user => user.role === "Account HOD")?.email;
//         const hodEmail = emails.find(user => user.role === "HOD")?.email;
    
//         console.log({ mdEmail, cooEmail, cfoEmail, accountHodEmail, hodEmail });
//         return { mdEmail, cooEmail, cfoEmail, accountHodEmail, hodEmail };
//       } catch (error) {
//         console.error("Error retrieving emails: ", error);
//       }
//     };
       
//     const requestee = await User.findByPk(userId, {
//       attributes: ['id', 'firstName', 'surname', 'email', 'employeeType']
//     });

//     const {email: msgEmail} = requestee;

//     const user = req.user;

//     const emails = await getEmails(request.departmentId);

//     // Log the CFO email
//     console.log("CFO Email:", emails.cfoEmail);
    

//     // Handle HOD-level approval
//     if (user.roleId === 10) {
//       if (request.departmentId !== user.departmentId) {
//         return res.status(403).json({ message: 'Access forbidden: Not authorized to approve/reject this request' });
//       }
      
//       // Save the HOD approval and comment, then exit
//       request.hodApprovalStatus = status;
//       request.comment = `${comment} by HOD`;
//       await request.save();

//       const mailOptions = {
//         from: 'demorequest@zohomail.com',
//         to: msgEmail,
//         subject: 'Request Status',
//         html: `
//           <p>Your request for ${itemName} has been ${status} by your HOD. With this Comment: &#39; ${comment} &#39;.</p>
//           <p>Thanks for using this app, See you on your next request. Internalops Pro Loves.</p>
//         `,
//       };

//       const mailCFO = {
//         from: 'demorequest@zohomail.com',
//         to: emails.cfoEmail,
//         subject: 'Request Action Needed',
//         cc: emails.cooEmail,
//         html: `
//           <p>The request for ${itemName} has been ${status} by the departmental HOD. With this Comment: &#39; ${comment} &#39;. Please review the request on the platform and take action.</p>
//           <p>Thanks for using this app. Internalops Pro Loves.</p>
//         `,
//       };

//       await transporter.sendMail(mailOptions);

//       if(request.hodApprovalStatus === "approved") {
//         await transporter.sendMail(mailCFO);
//       }

//       return res.status(200).json(request);
//     }

//     else if ([3, 4, 11].includes(user.roleId)) {
//       request.status = status;
//       if(user.roleId === 3) {
//         request.comment = `${comment} by MD`;
//         request.finalStatus = status
//         request.mdApprovalStatus = status;
//         request.status = status;
//         await request.save();

//         if (status === 'rejected') {
//           request.status = 'rejected';
//           await request.save();
//         }

//         const mailOptions = {
//           from: 'demorequest@zohomail.com',
//           to: msgEmail,
//           subject: 'Request Status',
//           html: `
//             <p>Your request for ${itemName} have been ${status} by the MD. With this Comment &#39; ${comment} &#39; .</p>
//             <p>Thanks for using this app, See you on your next request. Internalops Pro Loves.</p>
//           `,
//         };

//         const mailAccount = {
//           from: 'demorequest@zohomail.com',
//           to: emails.accountHodEmail,
//           subject: 'Request Action Needed',
//           html: `
//             <p>The request for ${itemName} has been ${status} by the MD. With this Comment: &#39; ${comment} &#39;. Please review the request on the platform and take action.</p>
//             <p>Thanks for using this app. Internalops Pro Loves.</p>
//           `,
//         };
  
//         await transporter.sendMail(mailOptions);

//         if(request.mdApprovalStatus === "approved") {
//           await transporter.sendMail(mailAccount);
//         }
//       }else if(user.roleId === 4) {
//         request.comment = `${comment} by COO`
//         request.cooApprovalStatus = status;

//         const mailOptions = {
//           from: 'demorequest@zohomail.com',
//           to: msgEmail,
//           subject: 'Request Status',
//           html: `
//             <p>Your request for ${itemName} have been ${status} by the COO. With this Comment &#39; ${comment} &#39; .</p>
//             <p>Thanks for using this app, See you on your next request. Internalops Pro Loves.</p>
//           `,
//         };

//         const mailMD = {
//           from: 'demorequest@zohomail.com',
//           to: emails.mdEmail,
//           subject: 'Request Action Needed',
//           html: `
//             <p>The request for ${itemName} has been ${status} by the COO. With this Comment: &#39; ${comment} &#39;. Please review the request on the platform and take action.</p>
//             <p>Thanks for using this app. Internalops Pro Loves.</p>
//           `,
//         };
  
//         await transporter.sendMail(mailOptions);

//         if(request.cooApprovalStatus === "approved") {
//           await transporter.sendMail(mailMD);
//         }
//       }else{
//         request.comment = `${comment} by CFO`
//         request.cfoApprovalStatus = status;

//         const mailOptions = {
//           from: 'demorequest@zohomail.com',
//           to: msgEmail,
//           subject: 'Request Status',
//           html: `
//             <p>Your request for ${itemName} have been ${status} by the CFO. With this Comment &#39; ${comment} &#39; .</p>
//             <p>Thanks for using this app, See you on your next request. Internalops Pro Loves.</p>
//           `,
//         };

//         const mailCOO = {
//           from: 'demorequest@zohomail.com',
//           to: emails.cooEmail,
//           subject: 'Request Action Needed',
//           html: `
//             <p>The request for ${itemName} has been ${status} by the CFO. With this Comment: &#39; ${comment} &#39;. Please review the request on the platform and take action.</p>
//             <p>Thanks for using this app. Internalops Pro Loves.</p>
//           `,
//         };
  
//         await transporter.sendMail(mailOptions);

//         if(request.cfoApprovalStatus === "approved") {
//           await transporter.sendMail(mailCOO);
//         }
//       }
//       await request.save();
//     } 
//    else if (user.roleId === 12) {
//       request.accountStatus = status;
//       request.comment = `${comment} by Account HOD`
//       await request.save();

//       const mailOptions = {
//         from: 'demorequest@zohomail.com',
//         to: msgEmail,
//         subject: 'Request Status',
//         html: `
//           <p>Your request for ${itemName} have been ${status} by the Account HOD. With this Comment &#39; ${comment} &#39; .</p>
//           <p>Thanks for using this app, See you on your next request. Internalops Pro Loves.</p>
//         `,
//       };

//       const mailAll = {
//         from: 'demorequest@zohomail.com',
//         to: emails.hodEmail,
//         cc: [emails.mdEmail, emails.cooEmail, emails.cfoEmail, emails.accountHodEmail],
//         subject: 'Request Action Needed',
//         html: `
//           <p>The request for ${itemName} has been ${status} by the HOD of Account. With this Comment: &#39; ${comment} &#39;. This request is now Closed.</p>
//           <p>Thanks for using this app. Internalops Pro Loves.</p>
//         `,
//       };

//       await transporter.sendMail(mailOptions);
//       if(request.accountStatus === "paid") {
//         await transporter.sendMail(mailAll);
//       }
//     } else{
//       return res.status(403).json({ message: 'Access forbidden: Not authorized to approve/reject this request' });
//     }

//     res.status(200).json(request);
//   } catch (error) {
//     console.error('Error updating request status:', error);
//     res.status(500).json({ message: 'Server error', error: error.message });
//   }
// };

exports.updateRequestStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, comment } = req.body;

    const userId = req.user.id;
    const userRoleId = req.user.roleId;
    const userDepartmentId = req.user.departmentId;
    const userRoleName = req.user.role?.name?.toLowerCase();
    console.log("Request ID:", id);
    const request = await Request.findByPk(id);
    if (!request) return res.status(404).json({ message: "Request not found" });

    const requestApprovers = await RequestApprover.findAll({
      where: { requestId: id },
      order: [['id', 'ASC']],
    });

    if (!requestApprovers.length)
      return res.status(400).json({ message: "No approvers configured for this request." });

    const currentApproverIndex = requestApprovers.findIndex(
      ra => ra.roleId === userRoleId
    );

    console.log("Current Approver Index:", currentApproverIndex);

    if (currentApproverIndex === -1)
      return res.status(403).json({ message: "You are not assigned to approve this request." });

    const currentApprover = requestApprovers[currentApproverIndex];

    if (currentApprover.approvalStatus !== 'pending') {
      return res.status(400).json({ message: `Request already ${currentApprover.approvalStatus} by your role.` });
    }

    // Ensure prior approvals are completed before proceeding
    for (let i = 0; i < currentApproverIndex; i++) {
      if (requestApprovers[i].approvalStatus !== 'approved') {
        return res.status(403).json({ message: "Previous approver must act before you." });
      }
    }

    // Update the current approver's status
    await currentApprover.update({
      approvalStatus: status,
      comment,
      approvedAt: new Date(),
    });

    // If rejected, mark the whole request as rejected
    if (status === 'rejected') {
      request.finalStatus = 'rejected';
      await request.save();
    } else {
      // Check if all have approved
      const allApproved = requestApprovers.every(ra => ra.approvalStatus === 'approved');

      request.finalStatus = allApproved ? 'approved' : 'pending';
      await request.save();
    }

    // Notify the requester
    const requestee = await User.findByPk(request.userId, {
      attributes: ["firstName", "surname", "email"]
    });

    const itemName = request.title || request.itemName || 'a request';

    await transporter.sendMail({
      from: 'demorequest@zohomail.com',
      to: requestee.email,
      subject: 'Request Status Update',
      html: `
        <p>Your request for <strong>${itemName}</strong> has been <strong>${status}</strong> by ${userRoleName?.toUpperCase()}.</p>
        <p>Comment: "${comment}"</p>
        <p>Internalops Pro Loves You.</p>
      `
    });

    // Create notification for the requester
    const approverUser = await User.findByPk(userId, { attributes: ['firstName', 'surname'] });
    const approverName = `${approverUser.firstName} ${approverUser.surname}`;
    
    await Notification.create({
      userId: request.userId,
      type: status === 'approved' ? 'request_approved' : 'request_rejected',
      title: status === 'approved' ? 'Request Approved' : 'Request Rejected',
      message: `Your request for "${itemName}" has been ${status} by ${approverName}.${comment ? ` Comment: "${comment}"` : ''}`,
      referenceId: request.id,
      referenceType: 'request',
      priority: status === 'rejected' ? 'high' : 'normal',
      actionUrl: `/requests/${request.id}`,
      metadata: { approverName, itemName, comment, status }
    });

    // Notify the next approver if not rejected
    if (status !== 'rejected' && request.finalStatus === 'pending') {
      const nextApprover = requestApprovers.find(ra => ra.approvalStatus === 'pending');

      if (nextApprover) {
        const nextApproverUser = await User.findOne({
          where: { roleId: nextApprover.roleId },
          attributes: ['id', 'email']
        });

        if (nextApproverUser) {
          await transporter.sendMail({
            from: 'demorequest@zohomail.com',
            to: nextApproverUser.email,
            subject: 'Request Approval Needed',
            html: `
              <p>The request for <strong>${itemName}</strong> has been approved by ${userRoleName?.toUpperCase()}.</p>
              <p>Comment: "${comment}"</p>
              <p>You are next in line to approve this request. Kindly log in and take action.</p>
              <p>Internalops Pro Loves You.</p>
            `,
          });

          // Create notification for next approver
          await Notification.create({
            userId: nextApproverUser.id,
            type: 'request_submitted',
            title: 'Request Pending Your Approval',
            message: `A request for "${itemName}" from ${requestee.firstName} ${requestee.surname} needs your approval.`,
            referenceId: request.id,
            referenceType: 'request',
            priority: 'high',
            actionUrl: `/requests/${request.id}`,
            metadata: { 
              requesterName: `${requestee.firstName} ${requestee.surname}`,
              itemName,
              previousApprover: approverName
            }
          });
        }
      }
    }

    return res.status(200).json({
      message: `Request ${status} by ${userRoleName}`,
      request,
    });

  } catch (err) {
    console.error("Error updating request status:", err);
    return res.status(500).json({ message: "Internal server error" });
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
