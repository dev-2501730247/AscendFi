const mongoose = require('mongoose');

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
    },
    password: {
      type: String,
      // Optional to support OAuth-only users
    },
    role: {
      type: String,
      enum: ['user', 'admin'],
      default: 'user',
    },
    githubId: {
      type: String,
      sparse: true,
    },
  },
  {
    timestamps: true,
  }
);

// Indexes for faster lookups
userSchema.index({ email: 1 });
userSchema.index({ githubId: 1 }, { sparse: true });

module.exports = mongoose.model('User', userSchema);
