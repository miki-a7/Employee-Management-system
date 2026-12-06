import { v2 as cloudinary } from "cloudinary";

const parseCloudinaryUrl = (value) => {
    if (!value?.trim()) return {};

    try {
        const url = new URL(value.trim());
        if (url.protocol !== "cloudinary:" || !url.hostname) {
            throw new Error();
        }

        return {
            cloud_name: url.hostname,
            api_key: decodeURIComponent(url.username),
            api_secret: decodeURIComponent(url.password),
        };
    } catch {
        throw new Error("CLOUDINARY_URL must be a valid Cloudinary URL.");
    }
};

const urlConfiguration = parseCloudinaryUrl(process.env.CLOUDINARY_URL);
const configuration = {
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME || urlConfiguration.cloud_name,
    api_key: process.env.CLOUDINARY_API_KEY || urlConfiguration.api_key,
    api_secret: process.env.CLOUDINARY_API_SECRET || urlConfiguration.api_secret,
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
