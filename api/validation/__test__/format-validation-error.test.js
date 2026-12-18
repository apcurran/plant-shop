import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { z } from "zod";
import { formatValidationError } from "../format-validation-error.js";

/**
 * @param {z.ZodType} schema
 * @param {unknown} data
 */
function errorFor(schema, data) {
    const result = schema.safeParse(data);
    assert.equal(result.success, false);
    return /** @type {z.ZodError} */ (result.error);
}

describe("formatValidationError", () => {
    test("prefixes the message with a dotted path", () => {
        const schema = z.object({
            items: z.array(z.object({ productId: z.number() })),
        });
        const message = formatValidationError(
            errorFor(schema, { items: [{ productId: "x" }] }),
        );
        assert.match(message, /^items\.0\.productId: \S/);
    });

    test("uses the bare message for a root-level issue", () => {
        const schema = z.array(z.number()).min(1);
        const err = errorFor(schema, []);
        assert.equal(formatValidationError(err), err.issues[0].message);
    });

    test("reports only the first issue", () => {
        const schema = z.object({ a: z.string(), b: z.string() });
        const message = formatValidationError(errorFor(schema, {}));
        assert.match(message, /^a: /);
        assert.doesNotMatch(message, /\bb\b/);
    });
});
