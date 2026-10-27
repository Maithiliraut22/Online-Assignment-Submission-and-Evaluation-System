
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const userSchema = new mongoose.Schema(
  {
    username: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    password: {
      type: String,
      required: true,
      minlength: 6,
      select: false,
    },
    role: {
      type: String,
      enum: ["student", "faculty"],
      required: true,
    },
    department: {
      type: String,
      trim: true,
      default: "",
    },
    studentId: {
      type: String,
      trim: true,
    },
    year: {
      type: String,
      trim: true,
      default: "",
    },
    classGroup: {
      type: String,
      trim: true,
      default: "",
    },
  },
  { timestamps: true }
);

userSchema.pre("save", async function () {
  if (!this.isModified("password")) return;
  this.password = await bcrypt.hash(this.password, 10);
});

userSchema.methods.matchPassword = function (plain) {
  return bcrypt.compare(plain, this.password);
};

userSchema.index({ studentId: 1 }, { unique: true, sparse: true });
userSchema.index({ role: 1, classGroup: 1 });

module.exports = mongoose.model("User", userSchema);
