
import "dotenv/config";
import User from "./models/User.js";
import bcrypt from "bcrypt";
import connectToDatabase from "./db/db.js";

const seedAdmin = async () => {
    const name = process.env.ADMIN_NAME?.trim();
    const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
    const password = process.env.ADMIN_PASSWORD;

    if (!name || !email || !password) {
        throw new Error("Set ADMIN_NAME, ADMIN_EMAIL, and ADMIN_PASSWORD before seeding.");
    }

    await connectToDatabase();

    if (await User.exists({ email })) {
        throw new Error("An account with ADMIN_EMAIL already exists.");
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    await User.create({
        name,
        email,
        password: hashedPassword,
        role: "admin",
    });

    console.log("Admin account created.");
}

seedAdmin().catch((error) => {
    console.error("Failed to seed admin account:", error.name || "Error", error.code || "");
    process.exitCode = 1;
});