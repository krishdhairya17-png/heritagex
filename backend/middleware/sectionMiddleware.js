const { isOperationsEnabled, isSectionAllowed } = require('../config/sections');

function requireSection(section) {
  return (req, res, next) => {
    if (section === 'operations' && !isOperationsEnabled()) {
      return res.status(404).json({ error: 'Operations is not available in this phase' });
    }
    if (!req.user || !isSectionAllowed(req.user.role, section)) {
      return res.status(403).json({ error: `Access denied to ${section} section` });
    }
    next();
  };
}

module.exports = {
  requireSection,
};

