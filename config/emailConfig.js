const nodemailer = require('nodemailer');
require('dotenv').config();

const transporter = nodemailer.createTransport({
  service: process.env.EMAIL_SERVICE,
  auth: {
    user: process.env.SENDGRID_API_KEY, // Use SendGrid API Key as user
    pass: '', // No password needed with SendGrid
  },
});

module.exports = transporter;
