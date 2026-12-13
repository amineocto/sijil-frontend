export interface FieldError {
  field: string;
  code: string;
}

export interface ProblemDetails {
  type?: string;
  title?: string;
  status?: number;
  detail?: string;
  code?: string;
  instance?: string;
  correlationId?: string;
  errors?: FieldError[];
}

export const UNEXPECTED_ERROR = "Une erreur inattendue est survenue.";
const UNREACHABLE_SERVICE = "Le service est injoignable. Vérifiez votre connexion puis réessayez.";

export class ApiError extends Error {
  readonly status: number;
  readonly type: string | undefined;
  readonly code: string | undefined;
  readonly correlationId: string | undefined;
  readonly fieldErrors: readonly FieldError[];

  constructor(status: number, problem: ProblemDetails, correlationId?: string) {
    super(problem.detail ?? problem.title ?? UNEXPECTED_ERROR);
    this.name = "ApiError";
    this.status = status;
    this.type = problem.type;
    this.code = problem.code;
    this.correlationId = problem.correlationId ?? correlationId;
    this.fieldErrors = problem.errors ?? [];
  }

  errorsByField(): Record<string, string[]> {
    const byField: Record<string, string[]> = {};
    for (const { field, code } of this.fieldErrors) {
      (byField[field] ??= []).push(code);
    }
    return byField;
  }
}

export function networkError(): ApiError {
  return new ApiError(0, { detail: UNREACHABLE_SERVICE });
}
