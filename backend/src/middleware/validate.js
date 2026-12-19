const AppError = require('../utils/AppError');

// Validates req.body (or req.params) with a Zod schema. The cleaned result is
// available to controllers as req.valid.body / req.valid.params.
function validate(schema, source = 'body') {
  return (req, _res, next) => {
    const result = schema.safeParse(req[source] ?? {});

    if (!result.success) {
      const fields = {};
      for (const issue of result.error.issues) {
        const key = issue.path.join('.') || '_';
        if (!fields[key]) fields[key] = [];
        fields[key].push(issue.message);
      }
      return next(
        new AppError(400, 'VALIDATION_ERROR', 'Please check the highlighted fields.', fields),
      );
    }

    req.valid = req.valid || {};
    req.valid[source] = result.data;
    return next();
  };
}

module.exports = validate;
