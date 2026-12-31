/**
 * Emergency seed: re-creates the product catalog (product, product_img,
 * product_extra_info) exactly as it was captured from the database on 2026-12-16.
 *
 * - Original IDs are preserved, because app_user_order_item rows reference
 *   product_id and product_extra_info_id.
 * - Rows are upserted (INSERT ... ON CONFLICT DO UPDATE), so the script is safe
 *   to re-run and never deletes anything (no TRUNCATE, so orders are untouched).
 * - SERIAL sequences are reset afterwards so new products get fresh IDs.
 * - Images are NOT re-uploaded: rows point at existing Cloudinary public_ids,
 *   which must still exist in the Cloudinary account.
 *
 * Tables must already exist. On a brand-new database run the schema first:
 *   psql "$DATABASE_URL" -f db/db-schema.sql
 *
 * Usage (from project root):
 *   node --env-file=.env db/seed-products.ts
 */
import type { ColumnSet } from "pg-promise";

import { db } from "./index.ts";
import { requireEnv } from "../util/require-env.ts";

type SeedProduct = {
    productId: number;
    title: string;
    category: string;
    description: string;
    img: {
        productImgId: number;
        altText: string;
        width: number;
        height: number;
        publicId: string;
    };
    extraInfo: {
        productExtraInfoId: number;
        size: number;
        /** Dollars, as DECIMAL text (e.g. "15.00") */
        price: string;
    }[];
};

const products: SeedProduct[] = [
    {
        productId: 4,
        title: "The Pothos Plant",
        category: "house plants",
        description:
            "Nunc blandit lacus eget metus porta, et egestas ligula blandit. Nunc diam est, laoreet et urna eu, interdum elementum est. In et leo eget mi egestas pretium. Etiam sollicitudin fringilla turpis, a porta erat faucibus nec. Nunc pharetra vitae ex sit amet mattis. Donec a pharetra arcu. Nam vitae lorem pellentesque, tempus magna id, convallis libero.",
        img: {
            productImgId: 3,
            altText: "Potted pothos plant sitting on a suspended shelf.",
            width: 1920,
            height: 2400,
            publicId: "evergreen-app/yfbvbevvnqhy7932vzdr",
        },
        extraInfo: [
            {
                productExtraInfoId: 6,
                size: 1,
                price: "15.00",
            },
            {
                productExtraInfoId: 7,
                size: 2,
                price: "20.00",
            },
            {
                productExtraInfoId: 8,
                size: 4,
                price: "25.00",
            },
        ],
    },
    {
        productId: 9,
        title: "The Succulent Medley",
        category: "house plants",
        description:
            "Donec pharetra, velit aliquam ultrices hendrerit, enim lectus rutrum erat, sit amet commodo lacus nisi ut neque. Nam posuere blandit velit, vitae tristique lectus. Cras auctor massa orci, a tincidunt erat fringilla imperdiet. Duis non felis at enim vehicula tempor. Mauris nisi quam, fermentum id metus sit amet, accumsan scelerisque nulla.",
        img: {
            productImgId: 8,
            altText: "Various potted succulents sitting on a table.",
            width: 640,
            height: 919,
            publicId: "evergreen-app/lyaxvszjuxxwz8m4w5m2",
        },
        extraInfo: [
            {
                productExtraInfoId: 15,
                size: 1,
                price: "10.00",
            },
            {
                productExtraInfoId: 16,
                size: 2,
                price: "15.00",
            },
            {
                productExtraInfoId: 17,
                size: 3,
                price: "20.00",
            },
        ],
    },
    {
        productId: 11,
        title: "The Peace Lily",
        category: "house plants",
        description:
            "Fusce eget placerat mauris. Nunc ut cursus dolor, sed molestie tellus. Pellentesque a rutrum arcu, sed hendrerit magna. Fusce tempus id dui non rutrum. Donec sollicitudin eu dolor vel tincidunt.",
        img: {
            productImgId: 10,
            altText: "Peace lily plant against a blue background.",
            width: 640,
            height: 417,
            publicId: "evergreen-app/hmaziot1tht2ople0unz",
        },
        extraInfo: [
            {
                productExtraInfoId: 21,
                size: 1,
                price: "15.00",
            },
            {
                productExtraInfoId: 22,
                size: 2,
                price: "19.00",
            },
            {
                productExtraInfoId: 23,
                size: 3,
                price: "25.00",
            },
        ],
    },
    {
        productId: 15,
        title: "The Fuji Apple",
        category: "fruit trees",
        description:
            "Proin eget venenatis sem. Praesent auctor pharetra dui, sit amet faucibus arcu sodales sit amet. Mauris vulputate rhoncus lectus, eu tincidunt velit venenatis sed.",
        img: {
            productImgId: 14,
            altText: "Ripe, red apple hanging on an apple tree.",
            width: 1920,
            height: 2880,
            publicId: "evergreen-app/aub2mdcqsbvwhp8aqtzo",
        },
        extraInfo: [
            {
                productExtraInfoId: 33,
                size: 1,
                price: "30.00",
            },
            {
                productExtraInfoId: 34,
                size: 2,
                price: "45.00",
            },
            {
                productExtraInfoId: 35,
                size: 3,
                price: "60.00",
            },
        ],
    },
    {
        productId: 16,
        title: "The Cherry Tree",
        category: "fruit trees",
        description:
            "Nulla et dictum arcu, in tincidunt nunc. Integer et arcu sed neque fringilla iaculis non et augue. Quisque quis lacus quis ipsum egestas cursus ut in urna. Fusce auctor sem neque, semper molestie odio dignissim sit amet.",
        img: {
            productImgId: 15,
            altText: "Red cherries hanging on a cherry tree.",
            width: 640,
            height: 427,
            publicId: "evergreen-app/alrvv2ucvgkh7bpuwmpa",
        },
        extraInfo: [
            {
                productExtraInfoId: 36,
                size: 1,
                price: "30.00",
            },
            {
                productExtraInfoId: 37,
                size: 2,
                price: "45.00",
            },
            {
                productExtraInfoId: 38,
                size: 3,
                price: "60.00",
            },
        ],
    },
    {
        productId: 17,
        title: "The Tangerine Tree",
        category: "fruit trees",
        description:
            "Aenean feugiat a ligula vitae aliquet. Praesent non rutrum nisl, in molestie metus. Praesent turpis purus, sollicitudin vitae vulputate quis, elementum sit amet neque. Duis ac rutrum nibh, at posuere dolor. Donec a convallis leo.",
        img: {
            productImgId: 16,
            altText: "Orange tangerines hanging on a tangerine tree.",
            width: 1280,
            height: 1920,
            publicId: "evergreen-app/akrepby66swwfb3yfrcr",
        },
        extraInfo: [
            {
                productExtraInfoId: 39,
                size: 1,
                price: "30.00",
            },
            {
                productExtraInfoId: 40,
                size: 2,
                price: "45.00",
            },
            {
                productExtraInfoId: 41,
                size: 3,
                price: "60.00",
            },
        ],
    },
    {
        productId: 18,
        title: "The Oak Tree",
        category: "shade trees",
        description:
            "Suspendisse finibus magna lacus, in varius orci finibus et. Sed a tellus vel magna congue aliquet. Proin eu quam tincidunt, blandit elit in, eleifend risus. Mauris ut lorem porta, maximus ante sit amet, lobortis ipsum.",
        img: {
            productImgId: 17,
            altText: "Green oak leaves after rainfall.",
            width: 640,
            height: 1138,
            publicId: "evergreen-app/fcz4lzh52tdxkioglfet",
        },
        extraInfo: [
            {
                productExtraInfoId: 42,
                size: 1,
                price: "20.00",
            },
            {
                productExtraInfoId: 43,
                size: 2,
                price: "30.00",
            },
            {
                productExtraInfoId: 44,
                size: 3,
                price: "40.00",
            },
        ],
    },
    {
        productId: 19,
        title: "The Ash Tree",
        category: "shade trees",
        description:
            "In ac metus sit amet nibh imperdiet semper nec ac ligula. Pellentesque ac justo eu orci eleifend dignissim sed ut erat. Ut sapien mauris, hendrerit ac sodales eu, placerat a ligula. Aenean nec tellus porttitor, dapibus purus et, consectetur leo.",
        img: {
            productImgId: 18,
            altText: "Close-up of green leaves on an ash tree.",
            width: 640,
            height: 960,
            publicId: "evergreen-app/mygbuzw38ywqqcpueuep",
        },
        extraInfo: [
            {
                productExtraInfoId: 45,
                size: 1,
                price: "20.00",
            },
            {
                productExtraInfoId: 46,
                size: 2,
                price: "30.00",
            },
            {
                productExtraInfoId: 47,
                size: 3,
                price: "40.00",
            },
        ],
    },
    {
        productId: 20,
        title: "The Pear Tree",
        category: "fruit trees",
        description:
            "Praesent finibus nibh eu mi fringilla, eu scelerisque nulla dignissim. Sed odio est, egestas nec velit eget, molestie vehicula dui. In quis diam sed ipsum luctus pulvinar vel non enim. Donec orci elit, malesuada eget maximus eget, sodales id sem. Etiam in ornare leo. Nulla libero odio, faucibus eu aliquam quis, hendrerit eu nulla.",
        img: {
            productImgId: 19,
            altText: "Fresh dew drops on a pear tree.",
            width: 640,
            height: 960,
            publicId: "evergreen-app/wsv58ea7eha0pcsjkzen",
        },
        extraInfo: [
            {
                productExtraInfoId: 48,
                size: 1,
                price: "20.00",
            },
            {
                productExtraInfoId: 49,
                size: 2,
                price: "30.00",
            },
            {
                productExtraInfoId: 50,
                size: 3,
                price: "40.00",
            },
        ],
    },
    {
        productId: 21,
        title: "The Maple Tree",
        category: "shade trees",
        description:
            "Duis ut lacus dapibus diam vestibulum pharetra. Fusce eget purus lacinia, congue augue nec, rhoncus ligula. Vestibulum molestie, lorem ultrices dignissim posuere, eros ligula commodo neque, id gravida lectus dolor vel sem. Donec ligula tortor, venenatis sit amet leo id, varius malesuada erat.",
        img: {
            productImgId: 20,
            altText:
                "Large maple tree with sunlight streaming through its red, yellow, and gold leaves.",
            width: 640,
            height: 853,
            publicId: "evergreen-app/qh0tyxmiodpfsqjqccud",
        },
        extraInfo: [
            {
                productExtraInfoId: 51,
                size: 1,
                price: "20.00",
            },
            {
                productExtraInfoId: 52,
                size: 2,
                price: "25.00",
            },
            {
                productExtraInfoId: 53,
                size: 3,
                price: "45.00",
            },
        ],
    },
    {
        productId: 23,
        title: "The Fig Tree",
        category: "fruit trees",
        description:
            "Aenean sed purus ut tortor porta consequat a eget lacus. In hac habitasse platea dictumst. Nunc semper tempor mi, non lacinia justo euismod rhoncus. Curabitur ultrices diam lorem, tincidunt suscipit justo blandit eget. Maecenas eu nisi tortor. Suspendisse maximus felis mollis, porta mi eu, egestas sapien.",
        img: {
            productImgId: 22,
            altText: "Fig tree with green leaves and fruit",
            width: 640,
            height: 853,
            publicId: "evergreen-app/omgayr1djxpnkaxcyngo",
        },
        extraInfo: [
            {
                productExtraInfoId: 57,
                size: 1,
                price: "12.00",
            },
            {
                productExtraInfoId: 58,
                size: 2,
                price: "15.00",
            },
            {
                productExtraInfoId: 59,
                size: 3,
                price: "30.00",
            },
        ],
    },
];

const { pgp } = db.$config;

const productCs = new pgp.helpers.ColumnSet(
    ["product_id", "title", "description", "category"],
    { table: "product" },
);
const productImgCs = new pgp.helpers.ColumnSet(
    [
        "product_img_id",
        "product_id",
        "alt_text",
        "width",
        "height",
        "public_id",
    ],
    { table: "product_img" },
);
const productExtraInfoCs = new pgp.helpers.ColumnSet(
    ["product_extra_info_id", "product_id", "size", "price"],
    { table: "product_extra_info" },
);

/**
 * Multi-row INSERT that updates every non-key column on primary-key conflict.
 */
function upsert(rows: object[], cs: ColumnSet, pk: string) {
    return (
        pgp.helpers.insert(rows, cs) +
        ` ON CONFLICT (${pk}) DO UPDATE SET ` +
        cs.assignColumns({ from: "EXCLUDED", skip: pk })
    );
}

const productRows = products.map((p) => ({
    product_id: p.productId,
    title: p.title,
    description: p.description,
    category: p.category,
}));
const productImgRows = products.map((p) => ({
    product_img_id: p.img.productImgId,
    product_id: p.productId,
    alt_text: p.img.altText,
    width: p.img.width,
    height: p.img.height,
    public_id: p.img.publicId,
}));
const productExtraInfoRows = products.flatMap((p) =>
    p.extraInfo.map((e) => ({
        product_extra_info_id: e.productExtraInfoId,
        product_id: p.productId,
        size: e.size,
        price: e.price,
    })),
);

async function seed() {
    // log the target (never the credentials) so it's obvious which DB is being seeded
    const target = new URL(requireEnv("DATABASE_URL"));
    console.log(
        `Seeding products into database "${target.pathname.slice(1)}" on ${target.hostname}...`,
    );

    await db.tx("seed-products", async (t) => {
        // parent table first, then children (FKs)
        await t.none(upsert(productRows, productCs, "product_id"));
        await t.none(upsert(productImgRows, productImgCs, "product_img_id"));
        await t.none(
            upsert(
                productExtraInfoRows,
                productExtraInfoCs,
                "product_extra_info_id",
            ),
        );

        // move SERIAL sequences past the highest id so future inserts don't collide
        for (const [table, col] of [
            ["product", "product_id"],
            ["product_img", "product_img_id"],
            ["product_extra_info", "product_extra_info_id"],
        ]) {
            await t.one(
                `SELECT setval(pg_get_serial_sequence($<table>, $<col>), (SELECT MAX($<col:name>) FROM $<table:name>))`,
                { table, col },
            );
        }
    });

    console.log(
        `Done: ${productRows.length} products, ${productImgRows.length} images, ${productExtraInfoRows.length} size/price rows.`,
    );
}

try {
    await seed();
} catch (err) {
    const errMsg = err instanceof Error ? err.message : String(err);
    console.error("Seed failed, transaction rolled back:", errMsg);
    process.exitCode = 1;
} finally {
    await db.$pool.end();
}
