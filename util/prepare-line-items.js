/**
 * @param {Array<{ title: string, unitAmount: number, productQuantity: number }>} itemsFromDbArr - Cart items with prices from the db (unit amount in cents)
 * @returns {Array<object>} - Line items ready for the Stripe API
 */
export function prepareLineItems(itemsFromDbArr) {
    return itemsFromDbArr.map((item) => ({
        price_data: {
            currency: "usd",
            product_data: {
                name: item.title,
            },
            unit_amount: item.unitAmount,
        },
        quantity: item.productQuantity,
    }));
}
