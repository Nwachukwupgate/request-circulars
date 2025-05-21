const nodemailer = require('nodemailer');
const dotenv = require('dotenv');

dotenv.config();

const transporter = nodemailer.createTransport({
  // host: "smtppro.zoho.com",
  host: "smtp.zoho.com",
  secure: true,
  port: 465,
  auth: {
    user: process.env.ZOHO_USERNAME,
    pass: process.env.ZOHO_PASS,
  },
});


module.exports = transporter;