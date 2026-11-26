const router = require('express').Router();
const c = require('./user.controller');
const v = require('./user.validation');
const validate = require('../../middleware/validate');
const { authenticate } = require('../../middleware/auth');

router.get('/profile', authenticate, c.getProfile);
router.patch('/profile', authenticate, validate(v.updateProfile), c.updateProfile);
router.patch('/change-password', authenticate, validate(v.changePassword), c.changePassword);
router.get('/:id', c.getPublicProfile);

module.exports = router;
