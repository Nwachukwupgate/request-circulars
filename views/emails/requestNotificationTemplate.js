function generateRequestEmail({ requestType, createdBy, fields = {} }) {
  const renderField = (label, value) => {
    if (!value) return '';
    return `<tr><td style="padding: 4px 8px;"><strong>${label}:</strong></td><td>${value}</td></tr>`;
  };

  const rows = Object.entries(fields)
    .map(([label, value]) => renderField(label, value))
    .join('');

  return `
    <div style="font-family: Arial, sans-serif; color: #333;">
      <h2 style="color: #005f8f;">New ${requestType} Request</h2>
      <p><strong>Created by:</strong> ${createdBy}</p>
      <table style="width: 100%; border-collapse: collapse; margin-top: 10px;">
        ${rows}
      </table>
      <p style="margin-top: 20px;">Please log in to the portal to take necessary action.</p>
    </div>
  `;
}

module.exports = generateRequestEmail;
