const postmark = require('postmark');
const dotenv = require('dotenv');

dotenv.config();

// Initialize the Postmark client
const client = new postmark.ServerClient(process.env.POSTMARK_API_KEY);

const sendEmail = (to, subject, text, html) => {
  const emailOptions = {
    From: process.env.EMAIL_FROM,
    To: to,
    Subject: subject,
    HtmlBody: html,
    TextBody: text
  };

  return new Promise((resolve, reject) => {
    client.sendEmail(emailOptions, (error, response) => {
      if (error) {
        return reject(error);
      }
      resolve(response);
    });
  });
};

module.exports = sendEmail;
