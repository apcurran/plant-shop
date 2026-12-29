import jwt from "jsonwebtoken";
import type { Request, Response, NextFunction } from "express";

import { requireEnv } from "../../util/require-env.ts";
import { isAuthUser } from "../../util/is-auth-user.ts";

const tokenSecret = requireEnv("TOKEN_SECRET");

export function verifyAdmin(req: Request, res: Response, next: NextFunction) {
    const authHeader = req.header("Authorization");

    if (!authHeader) {
        return res.status(401).json({ error: "Access denied." });
    }

    const parts = authHeader.split(" ");

    if (
        parts.length !== 2 ||
        parts[0].toLowerCase() !== "bearer" ||
        !parts[1]
    ) {
        return res
            .status(401)
            .json({ error: "Malformed Authorization header." });
    }

    const token = parts[1];

    jwt.verify(token, tokenSecret, { algorithms: ["HS256"] }, (err, user) => {
        if (err) {
            console.error(err);

            return res.status(403).json({ error: "Invalid or expired token." });
        }

        if (!isAuthUser(user)) {
            console.error("Token payload is not a valid AuthUser");

            return res.status(403).json({
                error: "Your session is invalid. Please log in again.",
            });
        }

        if (!user.isAdmin) {
            return res.status(403).json({ error: "Unauthorized access." });
        }

        // Authentication and authorization passed
        req.user = user;
        next();
    });
}
