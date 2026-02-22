import mongoose, { ConnectOptions } from "mongoose";

export async function connectDB() {
  const uri = process.env.MONGODB_URI?.trim();

  if (!uri) {
    console.warn("MONGODB_URI no definida. Iniciando BiTube API en modo demo sin MongoDB.");
    return false;
  }

  try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 } as ConnectOptions);
    console.log("MongoDB conectada correctamente.");
    return true;
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`No se pudo conectar a MongoDB: ${message}`);
    console.warn("La API continuara en modo demo usando datos locales.");
    return false;
  }
}

export function isDatabaseConnected() {
  return mongoose.connection.readyState === 1;
}
