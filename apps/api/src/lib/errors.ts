import { ZodError } from 'zod';

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly fields: Record<string, string> | undefined;
  public readonly code: string | undefined;

  constructor(
    statusCode: number,
    message: string,
    options?: { fields?: Record<string, string>; code?: string },
  ) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.fields = options?.fields;
    this.code = options?.code;
  }
}

export function formatZodErrors(err: ZodError): Record<string, string> {
  const fields: Record<string, string> = {};
  for (const issue of err.issues) {
    const key = issue.path.length > 0 ? issue.path.join('.') : 'general';
    if (!fields[key]) {
      fields[key] = issue.message;
    }
  }
  return fields;
}

export function parseBody<T>(schema: { parse: (data: unknown) => T }, data: unknown): T {
  return schema.parse(data);
}
