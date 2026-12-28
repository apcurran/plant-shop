import type { OrderItem } from "../types/order-item.ts";

/**
 * @param itemsArr - Items with a unit price in cents
 * @returns - Order total in cents
 * @throws - If validation fails
 */
export function calcOrderTotal(
    itemsArr: Pick<OrderItem, "unitAmount" | "productQuantity">[],
): number {
    // Validate input array
    if (!Array.isArray(itemsArr) || itemsArr.length === 0) {
        throw new Error("Invalid items array");
    }

    return itemsArr.reduce((total, itemObj) => {
        // Validate unit amount is a positive integer (cents)
        if (!Number.isInteger(itemObj.unitAmount) || itemObj.unitAmount <= 0) {
            throw new Error("Invalid unit amount: must be positive integer");
        }

        // Validate quantity is positive integer
        if (
            !Number.isInteger(itemObj.productQuantity) ||
            itemObj.productQuantity <= 0
        ) {
            throw new Error("Invalid quantity: must be positive integer");
        }

        return total + itemObj.unitAmount * itemObj.productQuantity;
    }, 0);
}
