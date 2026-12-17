const router = require('express').Router();
const { validateId } = require('../middleware/validateRequest');
const { signup, login, getMe, findAccount, updateRole } = require('../controllers/authController');
const { authenticate, authorize } = require('../middleware/auth');

const { rateLimit } = require('express-rate-limit');
const { RateLimitError } = require('../utils/errors');

const limitAuthRequests = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: (req, res, next) => next(new RateLimitError('Too many authentication requests. Try again later.'))
});

router.post('/signup', limitAuthRequests, signup);
router.post('/login', limitAuthRequests, login);
router.get('/me', authenticate, getMe);
router.get('/users/lookup', authenticate, authorize('Admin'), findAccount);
router.put('/users/:id/role', authenticate, authorize('Admin'), validateId, updateRole);

module.exports = router;
