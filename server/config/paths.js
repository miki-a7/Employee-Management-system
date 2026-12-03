import path from "node:path";
import { fileURLToPath } from "node:url";

const serverDirectory = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

export const uploadsDirectory = path.join(serverDirectory, "public", "uploads");
