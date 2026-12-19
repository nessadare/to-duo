function validate(schema) {
  return function validationMiddleware(req, _res, next) {
    const result = schema.safeParse(req.body);

    if (!result.success) {
      const error = new Error("Invalid input data");
      error.status = 400;
      error.code = "VALIDATION_ERROR";
      error.details = result.error.issues.map((issue) => ({
        field: issue.path.join(".") || "(root)",
        issue: issue.message,
      }));
      next(error);
      return;
    }

    req.body = result.data;
    next();
  };
}

module.exports = {
  validate,
};
