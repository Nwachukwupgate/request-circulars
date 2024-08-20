exports.generatePassword = (email, firstName) => {
    return `${firstName.slice(0, 2).toLowerCase()}${email.slice(0, 2).toLowerCase()}${Math.random().toString(36).slice(-8)}`;
  };
  