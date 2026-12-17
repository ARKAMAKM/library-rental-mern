// Error with an HTTP status code, thrown from controllers and turned into a JSON response
// by the error handler middleware.
class ApiError extends Error {
  constructor(statusCode, message) {
    super(message);
    this.statusCode = statusCode;
  }
}

module.exports = ApiError;
