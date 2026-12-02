import mongoose from "mongoose";

const LocationSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, index: true },
    code: { type: String, required: true, unique: true, lowercase: true, trim: true },
    type: { type: String, enum: ["gate", "block", "room", "classroom", "laboratory", "library", "auditorium", "examination_center", "student_service", "hostel", "sports", "medical", "landmark", "parking", "transport", "administrative_building", "facility"], required: true },
    parent: { type: mongoose.Schema.Types.ObjectId, ref: "Location", default: null },
    floor: Number,
    lat: Number,
    lng: Number,
    description: String,
    keywords: [String],
    accessible: { type: Boolean, default: null },
    qrCode: { type: String, unique: true, sparse: true },
    aliases: { type: [String], default: [] },
    blockNumber: { type: String, default: null },
    department: { type: String, default: null },
    dataSource: { type: String, default: "unknown" },
    nameSource: { type: String, default: null },
    coordinateSource: { type: String, default: null },
    verificationStatus: { type: String, enum: ["verified", "unverified", "sample"], default: "unverified", index: true },
    isSample: { type: Boolean, default: false, index: true },
    isActive: { type: Boolean, default: true, index: true },
    verifiedAt: { type: Date, default: null },
    floors: { type: [Number], default: [] },
  },
  { timestamps: true }
);

export default mongoose.models.Location || mongoose.model("Location", LocationSchema);
