const rateLimit = require('express-rate-limit');

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    ok: false,
    error: {
      message: 'มีการส่งคำขอมากเกินไป กรุณารอ 15 นาทีแล้วลองใหม่อีกครั้ง',
    },
  },
});

module.exports = {
  authLimiter,
};
