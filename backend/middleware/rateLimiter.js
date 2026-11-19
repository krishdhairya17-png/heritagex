const rateLimit = require('express-rate-limit');


const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, 
  max: 10000,
  standardHeaders: true, 
  legacyHeaders: false, 
  message: {
    error: 'Too many requests from this IP address. Please try again after 15 minutes.'
  },
  skip: () => process.env.NODE_ENV !== 'production'
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, 
  max: process.env.NODE_ENV === 'production' ? 15 : 1000,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'Too many authentication attempts from this IP address. Please try again after 15 minutes.'
  },
  skip: () => process.env.NODE_ENV !== 'production'
});

module.exports = {
  apiLimiter,
  authLimiter
};
