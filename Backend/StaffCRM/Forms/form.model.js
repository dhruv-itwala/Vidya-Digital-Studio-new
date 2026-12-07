import mongoose from "mongoose";

export const QUESTION_TYPES = [
  "short_text",
  "paragraph",
  "email",
  "phone",
  "date",
  "rating",
  "yes_no",
  "radio",
  "checkboxes",
  "dropdown",
  "file",
];

const QuestionSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    label: { type: String, required: true, trim: true },
    type: { type: String, enum: QUESTION_TYPES, required: true },
    placeholder: { type: String, default: "", trim: true },
    required: { type: Boolean, default: false },
    options: { type: [String], default: [] },
    allowOther: { type: Boolean, default: false },
  },
  { _id: false }
);

const FormSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      default: "",
      trim: true,
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      index: true,
    },
    questions: {
      type: [QuestionSchema],
      default: [],
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    limitOneResponse: {
      type: Boolean,
      default: true,
    },
    thankYouMessage: {
      type: String,
      default:
        "Thank you for submitting your details! Our team will review your response shortly.",
      trim: true,
    },
    responseCount: {
      type: Number,
      default: 0,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
  },
  { timestamps: true }
);

FormSchema.index({ createdAt: -1 });

export default mongoose.model("Form", FormSchema);
