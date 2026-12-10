const User = require('../models/User');
const generateToken = require('../utils/generateToken');
const { ValidationError, UnauthorizedError, NotFoundError, ForbiddenError } = require('../utils/errors');

// Roles that can be self-selected at signup. Admin accounts can only be
// created or granted by an existing Admin.
const SELF_SIGNUP_ROLES = ['Reader', 'Fact-Checker'];

// POST /api/auth/signup
exports.signup = async (req, res, next) => {
  try {
    const { name, email, password, role } = req.body;

    if (!name || !email || !password) {
      throw new ValidationError('Name, email and password are required');
    }

    if (role && !SELF_SIGNUP_ROLES.includes(role)) {
      throw new ForbiddenError(
        `Role '${role}' cannot be self-assigned. Allowed roles: ${SELF_SIGNUP_ROLES.join(', ')}`
      );
    }

    const existing = await User.findOne({ email });
    if (existing) {
      return res.status(409).json({
        error: 'DuplicateKeyError',
        message: 'An account with this email already exists'
      });
    }

    const user = await User.create({
      name,
      email,
      password,
      role: role || 'Reader'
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
    const { email, password } = req.body;

    if (!email || !password) {
      throw new ValidationError('Email and password are required');
    }

    // password is select: false, so request it explicitly
    const user = await User.findOne({ email }).select('+password');

    if (!user) {
      throw new UnauthorizedError('Invalid email or password');
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      throw new UnauthorizedError('Invalid email or password');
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

// PUT /api/auth/users/:id/role  (Admin only)
exports.updateRole = async (req, res, next) => {
  try {
    const { role } = req.body;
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
