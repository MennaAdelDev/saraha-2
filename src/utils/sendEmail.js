const nodemailer = require('nodemailer');

let transporter;
const getTransporter = () => {
  if (!transporter) {
    const port = Number(process.env.SMTP_PORT) || 465;
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure: port === 465,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    });
  }
  return transporter;
};

const sendEmail = ({ to, subject, html }) =>
  getTransporter().sendMail({ from: process.env.MAIL_FROM, to, subject, html });

const TITLES = {
  confirm: 'Confirm your email',
  reset: 'Reset your password',
};

const sendOtpEmail = (to, otp, purpose) => {
  const ttl = Number(process.env.OTP_TTL_SECONDS) || 120;
  return sendEmail({
    to,
    subject: `Saraha App - ${TITLES[purpose] || 'Verification code'}`,
    html: `
      <div style="font-family:Arial,sans-serif;max-width:480px;margin:auto">
        <h2>${TITLES[purpose] || 'Verification code'}</h2>
        <p>Your verification code is:</p>
        <p style="font-size:32px;letter-spacing:8px;font-weight:bold">${otp}</p>
        <p>This code expires in ${Math.round((ttl / 60) * 10) / 10} minute(s). If you didn't request it, ignore this email.</p>
      </div>`,
  });
};

module.exports = { sendEmail, sendOtpEmail };
