import mongoose from "mongoose";

const videoSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, default: "" },
    thumbnailUrl: { type: String, required: true },
    videoUrl: { type: String, required: true },
    channelName: { type: String, required: true },
    section: {
      type: String,
      enum: [
        "Inicio",
        "Shorts",
        "Suscripciones",
        "Tu",
        "Tu canal",
        "Biblioteca",
        "Historial",
        "Explorar",
        "En directo",
        "Me gusta"
      ],
      default: "Inicio"
    },
    category: { type: String, default: "Todo" },
    duration: { type: String, default: "0:00" },
    uploadedAt: { type: String, default: "Recien subido" },
    views: { type: Number, default: 0 },
    tags: [{ type: String }]
  },
  {
    timestamps: true
  }
);

videoSchema.index({ section: 1, category: 1, createdAt: -1 });
videoSchema.index({ channelName: 1, createdAt: -1 });
videoSchema.index({ views: -1, createdAt: -1 });
videoSchema.index({ title: "text", channelName: "text", tags: "text" });

export const Video = mongoose.model("Video", videoSchema);
