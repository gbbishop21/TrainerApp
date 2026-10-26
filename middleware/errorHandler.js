function errorHandler(err, _req, res, _next) {
  console.error(err);

  if (err?.code === "ER_DUP_ENTRY") {
    return res.status(409).json({
      success: false,
      message: "That record already exists",
    });
  }
  if (err?.code === "ER_DATA_TOO_LONG") {
    return res.status(400).json({
      success: false,
      message: "One of the values you entered is too long",
    });
  }

  // Errors raised deliberately with a status keep their message; anything
  // unexpected gets a generic one so internal details (SQL, stack messages)
  // never reach the client.
  const statusCode = err.statusCode || 500;
  res.status(statusCode).json({
    success: false,
    message:
      statusCode < 500 && err.message
        ? err.message
        : "Something went wrong on our side. Please try again.",
  });
}

module.exports = errorHandler;
