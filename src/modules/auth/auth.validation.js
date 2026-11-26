const Joi = require('joi');

const email = Joi.string().email().lowercase().required();
const password = Joi.string().min(8).max(64).required();
const otp = Joi.string().length(6).pattern(/^\d+$/).required();

exports.signup = Joi.object({
  name: Joi.string().min(2).max(50).required(),
  email,
  password,
  confirmPassword: Joi.valid(Joi.ref('password')).required().messages({ 'any.only': 'Passwords do not match' }),
  gender: Joi.string().valid('male', 'female'),
});
exports.confirmEmail = Joi.object({ email, otp });
exports.emailOnly = Joi.object({ email });
exports.login = Joi.object({ email, password: Joi.string().required() });
exports.refresh = Joi.object({ refreshToken: Joi.string().required() });
exports.logout = Joi.object({ refreshToken: Joi.string() });
exports.resetPassword = Joi.object({ email, otp, newPassword: password });
