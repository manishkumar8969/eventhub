const AppError = require('../utils/AppError');

/**
 * Validates req[target] against a Zod schema and replaces it with parsed output.
 * @param {import('zod').ZodTypeAny} schema
 * @param {'body'|'query'|'params'} [target='body']
 */
const validate = (schema, target = 'body') => {
  return (req, _res, next) => {
    const result = schema.safeParse(req[target]);
    if (!result.success) {
      const errors = result.error.issues.map((issue) => ({
        field: issue.path.join('.') || target,
        message: issue.message,
      }));
      return next(new AppError('Validation failed', 400, errors));
    }

    req[target] = result.data;
    return next();
  };
};

module.exports = validate;
