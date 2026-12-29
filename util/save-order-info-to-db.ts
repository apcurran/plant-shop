import type { ITask } from "pg-promise";

import type { OrderItem } from "../types/order-item.ts";
import type { CreateCheckoutSession } from "../api/validation/orders-validation.ts";

export async function saveOrderInfoToDb(
    itemsInfoFromDb: Pick<
        OrderItem,
        "productId" | "productExtraInfoId" | "productQuantity"
    >[],
    userId: number,
    paymentTotal: number,
    shippingAddress: CreateCheckoutSession["userData"],
    currDate: Date,
    currTask: ITask<{}>,
): Promise<number> {
    return currTask.tx("order-info-transaction", async (currTx) => {
        // Save order to app_user_order table (returning the order_id)
        const insertedOrderId = (
            await currTx.one<{ order_id: number }>(
                `
                INSERT INTO app_user_order
                    (user_id, total_cost, street, city, state, zip, created_at)
                VALUES
                    ($<userId>, $<paymentTotal>, $<street>, $<city>, $<state>, $<zip>, $<currDate>)
                RETURNING order_id
            `,
                {
                    userId,
                    paymentTotal,
                    street: shippingAddress.street,
                    city: shippingAddress.city,
                    state: shippingAddress.state,
                    zip: shippingAddress.zip,
                    currDate,
                },
            )
        ).order_id;

        // Iterate through itemsInfoFromDb and save each obj data to app_user_order_item table
        for (let {
            productId,
            productExtraInfoId,
            productQuantity,
        } of itemsInfoFromDb) {
            await currTx.none(
                `
                    INSERT INTO app_user_order_item
                        (order_id, product_id, product_extra_info_id, product_qty)
                    VALUES
                        ($<insertedOrderId>, $<productId>, $<productExtraInfoId>, $<productQuantity>)
                `,
                {
                    insertedOrderId,
                    productId,
                    productExtraInfoId,
                    productQuantity,
                },
            );
        }

        return insertedOrderId;
    });
}
