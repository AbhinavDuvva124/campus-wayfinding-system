import mongoose from "mongoose";

const VisitorRequestSchema = new mongoose.Schema(
  {
    name: { type: String, trim: true, maxlength: 120 },
    email: { type: String, trim: true },
    phone: { type: String, trim: true },
    type: { type: String, enum: ["help", "issue", "assistance"], default: "help" },
    message: { type: String, required: true, maxlength: 1000 },
    currentLocation: { type: String, trim: true, maxlength: 160 },
    destination: { type: String, trim: true, maxlength: 160 },
    location: { type: mongoose.Schema.Types.ObjectId, ref: "Location", default: null },
    status: { type: String, enum: ["open", "pending", "in_progress", "resolved"], default: "pending" },
    adminNote: String,
    resolvedAt: Date,
  },
  { timestamps: true }
);

export default mongoose.models.VisitorRequest || mongoose.model("VisitorRequest", VisitorRequestSchema);
