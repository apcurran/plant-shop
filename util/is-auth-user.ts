import type { AuthUser } from "../types/auth-user.ts";

export function isAuthUser(value: unknown): value is AuthUser {
    return (
        typeof value === "object" &&
        value !== null &&
        "_id" in value &&
        typeof value._id === "number" &&
        "firstName" in value &&
        typeof value.firstName === "string" &&
        "isAdmin" in value &&
        typeof value.isAdmin === "boolean"
    );
}
