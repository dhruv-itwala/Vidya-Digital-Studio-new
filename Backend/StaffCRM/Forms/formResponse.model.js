import mongoose from "mongoose";

const AnswerSchema = new mongoose.Schema(
  {
    questionId: { type: String, required: true },
    label: { type: String, required: true },
    type: { type: String, required: true },
    value: { type: mongoose.Schema.Types.Mixed, default: "" },
    fileUrl: { type: String, default: "" },
    filePublicId: { type: String, default: "" },
    fileName: { type: String, default: "" },
  },
  { _id: false }
);

const FormResponseSchema = new mongoose.Schema(
  {
    form: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Form",
      required: true,
      index: true,
    },
    respondentEmail: {
      type: String,
      default: "",
      trim: true,
      lowercase: true,
    },
    answers: {
      type: [AnswerSchema],
      default: [],
    },
    submittedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

FormResponseSchema.index({ form: 1, submittedAt: -1 });
FormResponseSchema.index(
  { form: 1, respondentEmail: 1 },
  {
    unique: true,
    partialFilterExpression: { respondentEmail: { $type: "string", $gt: "" } },
  }
);

export default mongoose.model("FormResponse", FormResponseSchema);
