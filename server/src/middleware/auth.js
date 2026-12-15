const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const User = require('../models/User');
const { UnauthorizedError, ForbiddenError } = require('../utils/errors');

// Verifies the Bearer token and attaches the user to req.user
const authenticate = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new UnauthorizedError('Authentication token required');
    }

    const token = authHeader.split(' ')[1];

    let decoded;
    try {
      decoded = jwt.verify(token, process.env.JWT_SECRET);
    } catch (err) {
      throw new UnauthorizedError('Invalid or expired token');
    }

    if (!mongoose.isObjectIdOrHexString(decoded?.id)) {
      throw new UnauthorizedError('Invalid or expired token');
    }

    const user = await User.findById(decoded.id);

    if (!user) {
      throw new UnauthorizedError('User no longer exists');
    }

    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
};

// Restricts access to the given roles
const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return next(new UnauthorizedError('Authentication required'));
    }
    if (!roles.includes(req.user.role)) {
      return next(
        new ForbiddenError(
          `Role '${req.user.role}' is not allowed to access this resource`
        )
      );
    }
    next();
  };
};

module.exports = { authenticate, authorize };
