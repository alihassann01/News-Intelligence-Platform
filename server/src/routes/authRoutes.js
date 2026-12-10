const router = require('express').Router();
const { signup, login, getMe, updateRole } = require('../controllers/authController');
const { authenticate, authorize } = require('../middleware/auth');

router.post('/signup', signup);
router.post('/login', login);
router.get('/me', authenticate, getMe);
router.put('/users/:id/role', authenticate, authorize('Admin'), updateRole);

module.exports = router;
