const mongoose = require('mongoose');
const { ValidationError } = require('../utils/errors');

const readBody = (req) => {
  if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
    throw new ValidationError('Request body must be a JSON object');
  }
  return req.body;
};

const validateId = (req, res, next) => {
  if (!mongoose.isObjectIdOrHexString(req.params.id)) {
    return next(new ValidationError('Invalid resource ID'));
  }
  next();
};

module.exports = { readBody, validateId };
