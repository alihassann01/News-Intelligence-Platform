const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const User = require('../models/User');
const { UnauthorizedError, ForbiddenError } = require('../utils/errors');

async function loadSession(token) {
  let decoded;
  try {
    decoded = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    throw new UnauthorizedError('Invalid or expired token');
  }

  if (!mongoose.isObjectIdOrHexString(decoded?.id)) {
    throw new UnauthorizedError('Invalid or expired token');
  }

  const user = await User.findById(decoded.id);
  if (!user) throw new UnauthorizedError('User no longer exists');
  return { user, expiresAt: decoded.exp * 1000 };
}

// Verifies the Bearer token and attaches the user to req.user
const authenticate = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new UnauthorizedError('Authentication token required');
    }

    const { user } = await loadSession(authHeader.split(' ')[1]);
    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
};

// Public reads can also use a signed-in session when a token is supplied.
const authenticateIfPresent = (req, res, next) => req.headers.authorization === undefined
  ? next()
  : authenticate(req, res, (error) => next(error instanceof UnauthorizedError ? undefined : error));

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

module.exports = { authenticate, authenticateIfPresent, authorize, loadSession };
