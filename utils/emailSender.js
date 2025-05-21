const transporter = require('../config/emailConfig');
const { circularTemplate } = require('./emailTemplate');

exports.sendCircularEmail = async (users, circularData) => {
  const { title } = circularData;

  const html = circularTemplate(circularData);

  const sendPromises = users.map(user =>
    transporter.sendMail({
      from: 'demorequest@zohomail.com',
      to: user.email,
      subject: `New Circular: ${title}`,
      html,
    })
  );

  await Promise.all(sendPromises);
};
