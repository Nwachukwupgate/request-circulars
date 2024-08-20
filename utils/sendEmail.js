const postmark = require("postmark");
const dotenv = require('dotenv');

dotenv.config();

const client = new postmark.ServerClient(process.env.POSTMARK_API_KEY);

const sendEmail = async (to, subject, htmlBody, textBody) => {
  try {
    await client.sendEmail({
      From: process.env.EMAIL_FROM,
      To: to,
      Subject: subject,
      HtmlBody: htmlBody,
      TextBody: textBody,
    });
    console.log("Email sent successfully");
  } catch (error) {
    console.error("Error sending email:", error);
  }
};

module.exports = sendEmail;
