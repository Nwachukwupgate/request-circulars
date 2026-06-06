const sendEmail = require('../utils/sendEmail');

const SUPPORT_INBOX =
  process.env.SUPPORT_INBOX_EMAIL || process.env.EMAIL_FROM || 'sales@internalops.pro';
const SUPPORT_CONSOLE_URL =
  process.env.SUPPORT_CONSOLE_URL || 'http://localhost:5173';

function ticketUrl(ticketId) {
  return `${SUPPORT_CONSOLE_URL}/tickets/${ticketId}`;
}

async function notifySupportNewTicket(ticket, company, user) {
  const companyLine = company?.name ? `${company.name} (#${company.id})` : 'No company linked';
  const userLine = user
    ? `${user.firstName} ${user.surname} (${user.email})`
    : ticket.contactEmail || 'Unknown user';

  await sendEmail(
    SUPPORT_INBOX,
    `[Support #${ticket.id}] ${ticket.subject}`,
    `
      <h2>New support ticket #${ticket.id}</h2>
      <p><strong>Subject:</strong> ${ticket.subject}</p>
      <p><strong>Category:</strong> ${ticket.category} · <strong>Priority:</strong> ${ticket.priority}</p>
      <p><strong>Company:</strong> ${companyLine}</p>
      <p><strong>From:</strong> ${userLine}</p>
      <p><strong>Description:</strong></p>
      <p>${(ticket.description || '').replace(/\n/g, '<br>')}</p>
      <p><a href="${ticketUrl(ticket.id)}">Open in support console</a></p>
    `,
    `New ticket #${ticket.id}: ${ticket.subject}\nFrom: ${userLine}\nCompany: ${companyLine}\n\n${ticket.description || ''}\n\nOpen: ${ticketUrl(ticket.id)}`
  );
}

async function notifyCustomerTicketCreated(ticket, userEmail, userName) {
  if (!userEmail) return;

  await sendEmail(
    userEmail,
    `We received your request (#${ticket.id})`,
    `
      <p>Hi ${userName || 'there'},</p>
      <p>Thanks for contacting Internalops support. We received your ticket:</p>
      <p><strong>${ticket.subject}</strong></p>
      <p>Our team will respond as soon as possible. Reference number: <strong>#${ticket.id}</strong></p>
    `,
    `Hi ${userName || 'there'},\n\nWe received your support ticket #${ticket.id}: ${ticket.subject}\n\nOur team will respond soon.`
  );
}

async function notifyCustomerSupportReply(ticket, message, userEmail, userName) {
  if (!userEmail) return;

  await sendEmail(
    userEmail,
    `Reply on your support ticket #${ticket.id}`,
    `
      <p>Hi ${userName || 'there'},</p>
      <p>Support replied to <strong>${ticket.subject}</strong>:</p>
      <blockquote style="border-left:3px solid #1A73E8;padding-left:12px;color:#555">
        ${message.replace(/\n/g, '<br>')}
      </blockquote>
      <p>Reply from Help Center if you need to follow up. Reference: #${ticket.id}</p>
    `,
    `Support replied to ticket #${ticket.id} (${ticket.subject}):\n\n${message}`
  );
}

async function notifySupportCustomerReply(ticket, message, user) {
  const userLine = user
    ? `${user.firstName} ${user.surname} (${user.email})`
    : ticket.contactEmail || 'Customer';

  await sendEmail(
    SUPPORT_INBOX,
    `[Support #${ticket.id}] Customer reply: ${ticket.subject}`,
    `
      <p><strong>${userLine}</strong> replied on ticket #${ticket.id}:</p>
      <blockquote style="border-left:3px solid #666;padding-left:12px;color:#555">
        ${message.replace(/\n/g, '<br>')}
      </blockquote>
      <p><a href="${ticketUrl(ticket.id)}">Open in support console</a></p>
    `,
    `Customer reply on ticket #${ticket.id} from ${userLine}:\n\n${message}\n\nOpen: ${ticketUrl(ticket.id)}`
  );
}

module.exports = {
  notifySupportNewTicket,
  notifyCustomerTicketCreated,
  notifyCustomerSupportReply,
  notifySupportCustomerReply,
};
