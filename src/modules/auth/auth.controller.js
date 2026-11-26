const User = require('../../models/user.model');
const AppError = require('../../utils/appError');
const catchAsync = require('../../utils/catchAsync');
const { createOtp, verifyOtp } = require('../../utils/otp');
const { sendOtpEmail } = require('../../utils/sendEmail');
const T = require('../../utils/token');

exports.signup = catchAsync(async (req, res) => {
  const { name, email, password, gender } = req.body;

  const existing = await User.findOne({ email });
  if (existing && existing.isConfirmed) throw new AppError('Email already exists', 409);

  if (existing) { // registered but never confirmed: update details and resend
    existing.name = name;
    existing.password = password;
    if (gender) existing.gender = gender;
    await existing.save();
  } else {
    await User.create({ name, email, password, gender });
  }

  const otp = await createOtp('confirm', email);
  await sendOtpEmail(email, otp, 'confirm');

  res.status(201).json({ success: true, message: 'Account created. Check your email for the confirmation code.' });
});

exports.confirmEmail = catchAsync(async (req, res) => {
  const { email, otp } = req.body;
  const user = await User.findOne({ email });
  if (!user) throw new AppError('Invalid code', 400);
  if (user.isConfirmed) throw new AppError('Email already confirmed', 400);

  await verifyOtp('confirm', email, otp);
  user.isConfirmed = true;
  await user.save();

  res.json({ success: true, message: 'Email confirmed, you can login now' });
});

exports.resendOtp = catchAsync(async (req, res) => {
  const { email } = req.body;
  const user = await User.findOne({ email });
  if (user && !user.isConfirmed) {
    const otp = await createOtp('confirm', email);
    await sendOtpEmail(email, otp, 'confirm');
  }
  // same response either way (no user enumeration)
  res.json({ success: true, message: 'If the account exists, a new code was sent' });
});

exports.login = catchAsync(async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email }).select('+password');
  if (!user || !(await user.comparePassword(password))) throw new AppError('Invalid email or password', 401);
  if (!user.isConfirmed) throw new AppError('Please confirm your email first', 403);

  const tokens = await T.issueTokens(user);
  res.json({ success: true, ...tokens, tokenType: 'Bearer' });
});

exports.refreshToken = catchAsync(async (req, res) => {
  const decoded = T.verifyRefresh(req.body.refreshToken);
  if (!(await T.isRefreshActive(decoded.sub, decoded.jti))) throw new AppError('Refresh token revoked', 401);

  const user = await User.findById(decoded.sub);
  if (!user || !user.isConfirmed) throw new AppError('User not found', 401);
  if (user.changedCredentialsAt && decoded.iat * 1000 < user.changedCredentialsAt.getTime()) {
    throw new AppError('Credentials changed, please login again', 401);
  }

  await T.revokeRefresh(decoded.sub, decoded.jti); // rotation: old one can't be reused
  const tokens = await T.issueTokens(user);
  res.json({ success: true, ...tokens, tokenType: 'Bearer' });
});

exports.logout = catchAsync(async (req, res) => {
  await T.blacklistAccess(req.token);
  if (req.body.refreshToken) {
    try {
      const d = T.verifyRefresh(req.body.refreshToken);
      if (d.sub === req.user.id) await T.revokeRefresh(d.sub, d.jti);
    } catch { /* ignore invalid refresh token on logout */ }
  }
  res.json({ success: true, message: 'Logged out' });
});

exports.forgotPassword = catchAsync(async (req, res) => {
  const { email } = req.body;
  const user = await User.findOne({ email });
  if (user && user.isConfirmed) {
    const otp = await createOtp('reset', email);
    await sendOtpEmail(email, otp, 'reset');
  }
  res.json({ success: true, message: 'If the account exists, a reset code was sent' });
});

exports.resetPassword = catchAsync(async (req, res) => {
  const { email, otp, newPassword } = req.body;
  const user = await User.findOne({ email });
  if (!user || !user.isConfirmed) throw new AppError('Invalid code', 400);

  await verifyOtp('reset', email, otp);
  user.password = newPassword;
  user.changedCredentialsAt = new Date();
  await user.save();
  await T.revokeAllRefresh(user.id);

  res.json({ success: true, message: 'Password updated, please login' });
});
