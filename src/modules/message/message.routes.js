const router = require('express').Router();
const rateLimit = require('express-rate-limit');
const c = require('./message.controller');
const v = require('./message.validation');
const validate = require('../../middleware/validate');
const { authenticate } = require('../../middleware/auth');

const sendLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 20,
  message: { success: false, message: 'Too many messages, try again later' },
});

router.get('/', authenticate, c.getMyMessages);
router.delete('/:id', authenticate, c.deleteMessage);
router.post('/:receiverId', sendLimiter, validate(v.send), c.sendMessage);

module.exports = router;
