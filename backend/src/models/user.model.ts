import mongoose from "mongoose";

const subscriptionSchema = new mongoose.Schema(
  {
    channel: { type: String, required: true, trim: true },
    subscribed: { type: Boolean, default: false },
    notify: { type: String, enum: ["none", "personalized", "all"], default: "none" }
  },
  { _id: false }
);

const historySchema = new mongoose.Schema(
  {
    videoId: { type: String, required: true },
    watchedAt: { type: String, required: true }
  },
  { _id: false }
);

const inboxMessageSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    title: { type: String, required: true },
    content: { type: String, required: true },
    type: { type: String, enum: ["system", "activity", "social"], default: "system" },
    createdAt: { type: String, required: true },
    read: { type: Boolean, default: false }
  },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    userId: { type: String, required: true, unique: true, index: true },
    name: { type: String, default: "Usuario BiTube" },
    handle: { type: String, default: "@bitube_user" },
    likedVideoIds: [{ type: String }],
    dislikedVideoIds: [{ type: String }],
    watchLaterVideoIds: [{ type: String }],
    history: [historySchema],
    subscriptions: { type: Map, of: subscriptionSchema, default: {} },
    channelMessages: { type: Map, of: [String], default: {} },
    inbox: { type: [inboxMessageSchema], default: [] }
  },
  { timestamps: true }
);

export const UserProfile = mongoose.model("UserProfile", userSchema);
