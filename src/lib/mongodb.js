import mongoose from "mongoose";

let cached = global._mongoose || (global._mongoose = { conn: null, promise: null });

export default async function connectDB() {
  const uri = process.env.MONGODB_URI?.trim();
  if (!uri) {
    const error = new Error(
      "Database is not configured. Set MONGODB_URI in .env.local for local development or in the deployment environment settings."
    );
    error.code = "MONGO_CONFIG";
    throw error;
  }
  if (!/^mongodb(?:\+srv)?:\/\//i.test(uri)) {
    const error = new Error("MONGODB_URI must be a mongodb:// or mongodb+srv:// connection string.");
    error.code = "MONGO_CONFIG";
    throw error;
  }

  if (cached.conn?.readyState === 1) return cached.conn;
  if (cached.promise) return cached.promise;

  const promise = mongoose.connect(uri, {
    dbName: process.env.MONGODB_DB_NAME?.trim() || "campus_wayfinding",
    serverSelectionTimeoutMS: 10_000,
    maxPoolSize: 10,
  }).then((connection) => {
    cached.conn = connection;
    return connection;
  }).catch((cause) => {
    cached.conn = null;
    const error = new Error(
      "Could not connect to MongoDB. Check the connection URI, Atlas IP access list, and DNS/network access."
    );
    error.code = "MONGO_CONNECTION";
    error.cause = cause;
    throw error;
  });

  cached.promise = promise;
  try {
    return await promise;
  } finally {
    if (cached.promise === promise) cached.promise = null;
  }
}
