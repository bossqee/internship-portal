function sendOk(res, data = null, status = 200) {
  return res.status(status).json({
    ok: true,
    data,
  });
}

function sendError(res, message, status = 400, details = null) {
  const payload = {
    ok: false,
    error: {
      message,
    },
  };
  if (details !== null && details !== undefined) {
    payload.error.details = details;
  }
  return res.status(status).json(payload);
}

module.exports = {
  sendOk,
  sendError,
};
