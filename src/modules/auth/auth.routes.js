const router = require('express').Router();
const c = require('./auth.controller');
const v = require('./auth.validation');
const validate = require('../../middleware/validate');
const { authenticate } = require('../../middleware/auth');

router.post('/signup', validate(v.signup), c.signup);
router.post('/confirm-email', validate(v.confirmEmail), c.confirmEmail);
router.post('/resend-otp', validate(v.emailOnly), c.resendOtp);
router.post('/login', validate(v.login), c.login);
router.post('/refresh-token', validate(v.refresh), c.refreshToken);
router.post('/logout', authenticate, validate(v.logout), c.logout);
router.post('/forgot-password', validate(v.emailOnly), c.forgotPassword);
router.post('/reset-password', validate(v.resetPassword), c.resetPassword);

module.exports = router;
