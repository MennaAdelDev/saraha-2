const Joi = require('joi');

exports.updateProfile = Joi.object({
  name: Joi.string().min(2).max(50),
  gender: Joi.string().valid('male', 'female'),
}).min(1);

exports.changePassword = Joi.object({
  oldPassword: Joi.string().required(),
  newPassword: Joi.string().min(8).max(64).required(),
});
