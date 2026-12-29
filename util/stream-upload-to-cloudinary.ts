import { Readable } from "stream";
import type { UploadApiResponse } from "cloudinary";

import { cloudinary } from "./cloudinary.ts";

export function streamUploadToCloudinary(
    imgFile: Express.Multer.File,
    folderPath: string,
): Promise<UploadApiResponse> {
    return new Promise((resolve, reject) => {
        if (!imgFile || !imgFile.buffer) {
            return reject(new Error("No file buffer provided for upload."));
        }

        const stream = cloudinary.uploader.upload_stream(
            {
                folder: folderPath,
            },
            (error, result) => {
                if (result) {
                    resolve(result);
                } else {
                    reject(error);
                }
            },
        );

        Readable.from(imgFile.buffer).pipe(stream);
    });
}
