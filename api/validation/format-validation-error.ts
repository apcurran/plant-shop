import type { ZodError } from "zod";

/**
 * Turn a ZodError into a single-line message for a 400 response body.
 * Uses only the first issue, prefixed with its dotted path when it has one.
 */
export function formatValidationError(err: ZodError): string {
    const [issue] = err.issues;

    if (!issue) return "Invalid request data.";

    const path = issue.path.map(String).join(".");

    return path ? `${path}: ${issue.message}` : issue.message;
}
