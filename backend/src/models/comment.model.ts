import mongoose from "mongoose";

const commentSchema = new mongoose.Schema(
  {
    videoId: { type: String, required: true, index: true },
    author: { type: String, required: true, trim: true, maxlength: 60 },
    content: { type: String, required: true, trim: true, maxlength: 600 },
    likes: { type: Number, default: 0, min: 0 }
  },
  {
    timestamps: true
  }
);

commentSchema.index({ videoId: 1, createdAt: -1 });

export const Comment = mongoose.model("Comment", commentSchema);

