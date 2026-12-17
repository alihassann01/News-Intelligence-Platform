const User = require('../models/User');
const { readBody } = require('../middleware/validateRequest');
const generateToken = require('../utils/generateToken');
const { ValidationError, InvalidCredentialsError, NotFoundError, ForbiddenError } = require('../utils/errors');

// POST /api/auth/signup
exports.signup = async (req, res, next) => {
  try {
    const { name, email, password, role } = readBody(req);

    if (typeof name !== 'string' || !name.trim() || name.trim().length > 100) {
      throw new ValidationError('Name must contain 1 to 100 characters');
    }
    if (typeof email !== 'string' || email.trim().length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      throw new ValidationError('Enter a valid email address');
    }
    if (typeof password !== 'string' || password.length < 8 || Buffer.byteLength(password) > 72 ||
        !/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/\d/.test(password)) {
      throw new ValidationError('Use 8 or more characters with uppercase, lowercase and a number, up to 72 bytes');
    }

    const normalizedEmail = email.trim().toLowerCase();

    if (role !== undefined && role !== 'Reader') {
      throw new ForbiddenError('Public signup only creates Reader accounts');
    }

    const existing = await User.findOne({ email: normalizedEmail });
    if (existing) {
      return res.status(409).json({
        error: 'DuplicateKeyError',
        message: 'An account with this email already exists'
      });
    }

    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password,
      role: 'Reader'
    });

    const token = generateToken(user._id, user.role);

    res.status(201).json({
      token,
      user: user.toJSON()
    });
  } catch (err) {
    next(err);
  }
};

// POST /api/auth/login
exports.login = async (req, res, next) => {
  try {
    const { email, password } = readBody(req);

    if (typeof email !== 'string' || !email.trim() || email.trim().length > 254 ||
        typeof password !== 'string' || !password) {
      throw new ValidationError('Email and password are required');
    }

    // password is select: false, so request it explicitly
    const user = await User.findOne({ email: email.trim().toLowerCase() }).select('+password');

    if (!user) {
      throw new InvalidCredentialsError();
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      throw new InvalidCredentialsError();
    }

    const token = generateToken(user._id, user.role);

    res.status(200).json({
      token,
      user: user.toJSON()
    });
  } catch (err) {
    next(err);
  }
};

// GET /api/auth/me
exports.getMe = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id);

    if (!user) {
      throw new NotFoundError('User not found');
    }

    res.status(200).json({ user: user.toJSON() });
  } catch (err) {
    next(err);
  }
};

// GET /api/auth/users/lookup (Admin only)
exports.findAccount = async (req, res) => {
  const { email } = req.query;
  if (typeof email !== 'string' || email.trim().length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
    throw new ValidationError('Enter a valid email address');
  }
  const user = await User.findOne({ email: email.trim().toLowerCase() }).select('name email role');
  if (!user) throw new NotFoundError('User not found');
  res.set('Cache-Control', 'no-store').json({ user: user.toJSON() });
};

// PUT /api/auth/users/:id/role  (Admin only)
exports.updateRole = async (req, res, next) => {
  try {
    const { role } = readBody(req);
    const { id } = req.params;

    if (!role || !['Reader', 'Fact-Checker', 'Admin'].includes(role)) {
      throw new ValidationError('Role must be one of: Reader, Fact-Checker, Admin');
    }

    if (id === req.user._id.toString()) {
      throw new ForbiddenError('Admins cannot change their own role');
    }

    const user = await User.findByIdAndUpdate(
      id,
      { role },
      { returnDocument: 'after', runValidators: true }
    );

    if (!user) {
      throw new NotFoundError('User not found');
    }

    res.status(200).json({ user: user.toJSON() });
  } catch (err) {
    next(err);
  }
};
