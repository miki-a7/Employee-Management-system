import { v2 as cloudinary } from "cloudinary";

const configuration = {
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
    secure: true,
};

export const isCloudinaryConfigured = Boolean(
    configuration.cloud_name
    && configuration.api_key
    && configuration.api_secret
);

if (isCloudinaryConfigured) {
    cloudinary.config(configuration);
}

export const uploadEmployeeImage = (buffer) => new Promise((resolve, reject) => {
    if (!isCloudinaryConfigured) {
        reject(new Error("Cloudinary is not configured."));
        return;
    }

    const stream = cloudinary.uploader.upload_stream(
        {
            folder: "hrms/employees",
            resource_type: "image",
            allowed_formats: ["jpg", "jpeg", "png", "webp"],
        },
        (error, result) => {
            if (error) {
                reject(error);
            } else if (!result?.secure_url) {
                reject(new Error("Cloudinary did not return a secure image URL."));
            } else {
                resolve(result);
            }
        }
    );

    stream.end(buffer);
});
