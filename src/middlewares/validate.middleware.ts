import type { NextFunction, Request, Response } from "express";
import type { ParamsDictionary } from "express-serve-static-core";
import type { ZodTypeAny } from "zod";

const formatValidationErrors = (schema: ZodTypeAny, value: unknown) => {
  const parsedValue = schema.safeParse(value);

  if (parsedValue.success) {
    return parsedValue;
  }

  return parsedValue;
};

export const validateBody = (schema: ZodTypeAny) => {
  return (req: Request, res: Response, next: NextFunction) => {
    const parsedBody = formatValidationErrors(schema, req.body);

    if (!parsedBody.success) {
      return res.status(400).json({
        success: false,
        message: "Validation failed",
        errors: parsedBody.error.flatten().fieldErrors,
      });
    }

    req.body = parsedBody.data;
    next();
  };
};

export const validateParams = (schema: ZodTypeAny) => {
  return (req: Request, res: Response, next: NextFunction) => {
    const parsedParams = formatValidationErrors(schema, req.params);

    if (!parsedParams.success) {
      return res.status(400).json({
        success: false,
        message: "Validation failed",
        errors: parsedParams.error.flatten().fieldErrors,
      });
    }

    req.params = parsedParams.data as ParamsDictionary;
    next();
  };
};

export const validateQuery = (schema: ZodTypeAny) => {
  return (req: Request, res: Response, next: NextFunction) => {
    const parsedQuery = formatValidationErrors(schema, req.query);

    if (!parsedQuery.success) {
      return res.status(400).json({
        success: false,
        message: "Validation failed",
        errors: parsedQuery.error.flatten().fieldErrors,
      });
    }

    next();
  };
};
