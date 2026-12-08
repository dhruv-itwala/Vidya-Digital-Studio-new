import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import { encryptText, decryptText } from "../utils/encryption.utils.js";

const credentialSchema = new mongoose.Schema(
  {
    platform: { type: String, required: true },
    username: String,
    password: {
      type: String,
      set: (val) => encryptText(val),
      get: (val) => decryptText(val),
    },
    note: String,
    addedAt: { type: Date, default: Date.now },
  },
  { toJSON: { getters: true }, toObject: { getters: true } },
);

const documentSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    url: { type: String, required: true },
    public_id: String,
    type: String,
    size: Number,
    uploadedAt: { type: Date, default: Date.now },
  },
  { _id: false },
);

const invoiceSchema = new mongoose.Schema(
  {
    invoiceNumber: String,
    title: { type: String, required: true },
    url: { type: String, required: true },
    public_id: String,
    amount: Number,
    status: {
      type: String,
      enum: ["paid", "unpaid", "pending", "partial", "cancelled"],
      default: "unpaid",
    },
    issueDate: { type: Date, default: Date.now },
    dueDate: Date,
  },
  { _id: true },
);

const transactionSchema = new mongoose.Schema({
  amount: {
    type: Number,
    min: 0,
  },
  date: { type: Date, default: Date.now },
  method: String,
  note: String,
});

const clientSchema = new mongoose.Schema(
  {
    profilePhoto: {
      url: String,
      public_id: String,
    },

    clientName: { type: String, required: true, trim: true },
    ownerName: String,
    email: { type: String, lowercase: true, trim: true },
    phone: String,
    address: String,

    services: [String],

    onboardingDate: {
      type: Date,
      default: Date.now,
    },

    // Client Portal Authentication (hashed via bcrypt)
    password: { type: String, select: false },

    // Client Portal Details
    contentCalendarLink: String,
    driveFolderLink: String,
    planDetails: String,
    deliverables: [String],

    googleSheetsConfig: {
      spreadsheetId: { type: String, trim: true },
      spreadsheetUrl: { type: String, trim: true },
      sheetTitle: String,
      connectedAt: Date,
      lastSyncedAt: Date,
      status: {
        type: String,
        enum: ["connected", "error", "disconnected"],
        default: "disconnected",
      },
      errorMessage: String,
      selectedTab: String,
      headerMapping: {
        type: Map,
        of: String,
        default: {},
      },
    },

    credentials: [credentialSchema],
    documents: [documentSchema],
    invoices: [invoiceSchema],
    transactions: [transactionSchema],
    notes: String,

    isActive: { type: Boolean, default: true },

    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
  },
  {
    timestamps: true,
    toJSON: { getters: true },
    toObject: { getters: true },
  },
);

// Pre-save hook: Automatically hash password if modified and not already a bcrypt hash
clientSchema.pre("save", async function () {
  if (!this.isModified("password") || !this.password) return;
  if (
    !this.password.startsWith("$2a$") &&
    !this.password.startsWith("$2b$") &&
    !this.password.startsWith("$2y$")
  ) {
    const salt = await bcrypt.genSalt(10);
    this.password = await bcrypt.hash(this.password, salt);
  }
});

clientSchema.index({ email: 1 });
clientSchema.index({ isActive: 1 });
clientSchema.index({ createdAt: -1 });

export default mongoose.model("Client", clientSchema);
