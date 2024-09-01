const nodemailer = require('nodemailer');
require('dotenv').config();

const transporter = nodemailer.createTransport({
  host: "sandbox.smtp.mailtrap.io",
  port: 2525,
  auth: {
    user: "82b53bd78fc540", // Use SendGrid API Key as user
    pass: "66e09e731e4b28", // No password needed with SendGrid
  },
});

module.exports = transporter;

// var transport = nodemailer.createTransport({
//   host: "sandbox.smtp.mailtrap.io",
//   port: 2525,
//   auth: {
//     user: "82b53bd78fc540",
//     pass: "66e09e731e4b28"
//   }
// });
