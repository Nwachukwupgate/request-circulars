exports.generatePassword = (email, firstName) => {
    return `${firstName.slice(0, 2).toLowerCase()}${email.slice(0, 2).toLowerCase()}${Math.random().toString(36).slice(-8)}`;
  };


exports.circularTemplate = ({ title, description, body, eventName, imageUrl }) => {
  return `
    <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; padding: 20px;">
      <div style="max-width: 600px; margin: auto; border: 1px solid #ddd; border-radius: 8px; overflow: hidden;">
        <div style="background-color: #004080; color: white; padding: 20px;">
          <h2 style="margin: 0;">📢 ${title}</h2>
        </div>
        <div style="padding: 20px;">
          ${body ? `<div style="margin-top: 15px;">${body}</div>` : ''}
          ${
            eventName
              ? `<p style="margin-top: 15px;"><strong>📅 Event:</strong> ${eventName}</p>`
              : ''
          }
          ${
            imageUrl
              ? `<div style="margin-top: 20px;"><img src="${imageUrl}" alt="attachment" style="max-width: 100%; border-radius: 4px;" /></div>`
              : ''
          }
        </div>
        <div style="background-color: #f5f5f5; padding: 10px; text-align: center; font-size: 12px;">
          <p style="margin: 0;">&copy; ${new Date().getFullYear()} Company. All rights reserved.</p>
        </div>
      </div>
    </div>
  `;
};

  