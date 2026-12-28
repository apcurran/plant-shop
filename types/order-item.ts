export type OrderItem = {
    productId: number;
    productExtraInfoId: number;
    productQuantity: number;
    title: string;
    size: number | null;
    /** Price in cents */
    unitAmount: number;
    imageUrl: string | null;
};
