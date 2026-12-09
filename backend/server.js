import "dotenv/config";
import mongoose from "mongoose";
import connectDB from "./config/db.js";

await connectDB();
console.log("Étape 3 OK : la connexion fonctionne.");

await mongoose.connection.close();