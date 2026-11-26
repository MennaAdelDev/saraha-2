const User = require('../../models/user.model');
const AppError = require('../../utils/appError');
const catchAsync = require('../../utils/catchAsync');
const { revokeAllRefresh, blacklistAccess } = require('../../utils/token');

const publicUser = (u) => ({ id: u.id, name: u.name, email: u.email, gender: u.gender, role: u.role, createdAt: u.createdAt });

exports.getProfile = (req, res) => res.json({ success: true, user: publicUser(req.user) });

exports.updateProfile = catchAsync(async (req, res) => {
  Object.assign(req.user, req.body);
  await req.user.save();
  res.json({ success: true, user: publicUser(req.user) });
});

exports.changePassword = catchAsync(async (req, res) => {
  const user = await User.findById(req.user.id).select('+password');
  if (!(await user.comparePassword(req.body.oldPassword))) throw new AppError('Old password is incorrect', 400);

  user.password = req.body.newPassword;
  user.changedCredentialsAt = new Date();
  await user.save();
  await revokeAllRefresh(user.id);
  await blacklistAccess(req.token);

  res.json({ success: true, message: 'Password changed, please login again' });
});

// public: what people see when they open a user's share link
exports.getPublicProfile = catchAsync(async (req, res) => {
  const user = await User.findOne({ _id: req.params.id, isConfirmed: true }).select('name');
  if (!user) throw new AppError('User not found', 404);
  res.json({ success: true, user: { id: user.id, name: user.name } });
});
