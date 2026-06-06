require('dotenv').config();

/**
 * Internal support API key — used to grant hidden offers (e.g. lifetime license)
 * without exposing them in the public product UI.
 */
function requireSupportKey(req, res, next) {
  const configuredKey = process.env.SUPPORT_API_KEY;

  if (!configuredKey) {
    return res.status(503).json({
      success: false,
      message: 'Support API is not configured',
    });
  }

  const providedKey = req.header('X-Support-Key');

  if (!providedKey || providedKey !== configuredKey) {
    return res.status(401).json({
      success: false,
      message: 'Invalid support credentials',
    });
  }

  next();
}

module.exports = { requireSupportKey };
