import axios from "axios";

const configuredApiUrl = import.meta.env.VITE_API_URL?.trim();
if (import.meta.env.PROD && !configuredApiUrl) {
    throw new Error("VITE_API_URL must be set for production builds.");
}

const configuredBase = configuredApiUrl || "http://localhost:5000";
const apiBaseUrl = /^https?:\/\//i.test(configuredBase)
    ? configuredBase
    : `https://${configuredBase}`;

export const API_BASE_URL = apiBaseUrl.replace(/\/+$/, "");

export const getImageUrl = (imagePath) => {
    if (typeof imagePath !== "string" || !imagePath.trim()) return "";

    const trimmedPath = imagePath.trim();
    if (/^https?:\/\//i.test(trimmedPath)) return trimmedPath;

    const filename = trimmedPath.replace(/^\/+/, "").replace(/^(?:public\/)?uploads\//, "");
    return `${API_BASE_URL}/${filename}`;
};

const apiClient = axios.create({ baseURL: API_BASE_URL });

export default apiClient;
