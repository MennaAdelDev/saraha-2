const Message = require('../../models/message.model');
const User = require('../../models/user.model');
const AppError = require('../../utils/appError');
const catchAsync = require('../../utils/catchAsync');

// Anonymous: no auth, sender is never stored
exports.sendMessage = catchAsync(async (req, res) => {
  const receiver = await User.findOne({ _id: req.params.receiverId, isConfirmed: true });
  if (!receiver) throw new AppError('User not found', 404);

  await Message.create({ content: req.body.content, receiver: receiver._id });
  res.status(201).json({ success: true, message: 'Message sent anonymously' });
});

exports.getMyMessages = catchAsync(async (req, res) => {
  const page = Math.max(parseInt(req.query.page) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit) || 20, 1), 100);

  const [messages, total] = await Promise.all([
    Message.find({ receiver: req.user._id }).sort('-createdAt').skip((page - 1) * limit).limit(limit).select('content createdAt'),
    Message.countDocuments({ receiver: req.user._id }),
  ]);

  res.json({ success: true, page, limit, total, messages });
});

exports.deleteMessage = catchAsync(async (req, res) => {
  const msg = await Message.findOneAndDelete({ _id: req.params.id, receiver: req.user._id });
  if (!msg) throw new AppError('Message not found', 404);
  res.json({ success: true, message: 'Message deleted' });
});
