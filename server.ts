import express, {
    type Request,
    type Response,
    type NextFunction,
} from "express";
import path from "path";
import { rateLimit } from "express-rate-limit";
import helmet from "helmet";
import multer from "multer";
import { z } from "zod";

import productsRouter from "./api/routes/products-router.ts";
import authRouter from "./api/routes/auth-router.ts";
import ordersRouter from "./api/routes/orders-router.ts";
import webhooksRouter from "./api/routes/webhooks-router.ts";
import { formatValidationError } from "./api/validation/format-validation-error.ts";

const PORT = process.env.PORT || 5000;
// Import routers
const app = express();
const isDev = process.env.NODE_ENV === "development";

if (isDev) {
    const { default: morgan } = await import("morgan");
    app.use(morgan("dev"));
}

// reduce fingerprinting
app.disable("x-powered-by");

// Middleware
app.use(
    helmet({
        contentSecurityPolicy: {
            directives: {
                "default-src": ["'self'"],
                // Allow images from self, data URIs, and Cloudinary
                "img-src": ["'self'", "data:", "https://res.cloudinary.com"],
                // Allow media vids
                "media-src": ["'self'", "https://res.cloudinary.com", "blob:"],
                // Allow scripts from your own domain (React's build files)
                "script-src": ["'self'", "'unsafe-inline'"],
                // enable Google Fonts to load for React client
                "style-src": [
                    "'self'",
                    "'unsafe-inline'",
                    "https://fonts.googleapis.com",
                ],
                "font-src": ["'self'", "https://fonts.gstatic.com"],
                // Connect-src must allow your API and Cloudinary if using their SDK
                "connect-src": ["'self'", "https://res.cloudinary.com"],
                "upgrade-insecure-requests": [],
            },
        },
        crossOriginResourcePolicy: {
            policy: "cross-origin",
        },
        crossOriginEmbedderPolicy: false,
    }),
);
// Stripe webhooks need the raw body for signature checks, so mount before
// express.json() parses it
app.use("/api/webhooks", webhooksRouter);
app.use(express.json({ limit: "1mb" }));
app.use(express.static(path.join(import.meta.dirname, "client", "build")));

// Rate-limiting setup
const authLimiter = rateLimit({
    windowMs: 1 * 60 * 1000, // 1 minute
    limit: 100,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: JSON.stringify({
        error: "Too many requests, please try again in a minute.",
    }),
});

// API routers
app.use("/api/products", productsRouter);
app.use("/api/auth", authLimiter, authRouter);
app.use("/api/orders", ordersRouter);

// General server error handling
// eslint-disable-next-line no-unused-vars
app.use((err: unknown, req: Request, res: Response, next: NextFunction) => {
    console.error(err);

    if (err instanceof z.ZodError) {
        return res.status(400).json({ error: formatValidationError(err) });
    }

    const errMsg = err instanceof Error ? err.message : String(err);

    if (
        err instanceof multer.MulterError ||
        errMsg === "Only JPEG, PNG, WebP, and AVIF images are allowed."
    ) {
        return res.status(400).json({ error: errMsg });
    }

    const message = isDev ? errMsg : "Internal server error";

    return res.status(500).json({ error: message });
});

// Catch-all GET handler to send back React's index.html file
app.get("/{*splat}", (req, res) => {
    res.sendFile(
        path.join(import.meta.dirname, "client", "build", "index.html"),
    );
});

app.listen(PORT, () =>
    console.log(
        `Server running in ${process.env.NODE_ENV} mode, and listening on port ${PORT}.`,
    ),
);
