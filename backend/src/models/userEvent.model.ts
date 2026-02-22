import mongoose from "mongoose";

const userEventSchema = new mongoose.Schema(
  {
    userId: { type: String, required: true, index: true },
    videoId: { type: String, default: "", index: true },
    eventType: {
      type: String,
      required: true,
      enum: [
        "impression",
        "play_start",
        "watch_progress",
        "watch_complete",
        "like",
        "dislike",
        "save_watch_later",
        "share",
        "search_query",
        "skip",
        "not_interested"
      ]
    },
    value: { type: Number, default: 0 },
    context: {
      section: { type: String, default: "" },
      category: { type: String, default: "" },
      source: { type: String, default: "" },
      query: { type: String, default: "" },
      device: { type: String, default: "" }
    },
    createdAtIso: { type: String, default: () => new Date().toISOString() }
  },
  { timestamps: true }
);

userEventSchema.index({ userId: 1, createdAt: -1 });
userEventSchema.index({ userId: 1, eventType: 1, createdAt: -1 });

export const UserEvent = mongoose.model("UserEvent", userEventSchema);
