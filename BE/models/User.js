const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  email: { type: String, required: true, unique: true },
  name: { type: String },
  firstName: { type: String },
  lastName: { type: String },
  picture: { type: String },
  pricing: { type: String, enum: ['free', 'pro', 'business'], default: 'free' },

  videoFilter: {
    category: {
      smoke: { type: Boolean, default: false },
      drink: { type: Boolean, default: false },
      sharpObjects: { type: Boolean, default: false },
      flammables: { type: Boolean, default: false },
      firearms: { type: Boolean, default: false },
      exposure: { type: Boolean, default: false }
    },
    action: {
      filtering: { type: Boolean, default: true },
      alert: { type: Boolean, default: true },
      logging: { type: Boolean, default: true }
    }
  },

  audioFilter: {
    category: {
      profanity: {
        type: String,
        enum: ['low', 'mid', 'high'],
        default: 'mid'
      },
      hateSpeech: { type: Boolean, default: false },
      bannedWords: { type: [String], default: [] }
    },
    action: {
      filtering: { type: Boolean, default: true },
      alert: { type: Boolean, default: true },
      logging: { type: Boolean, default: true }
    }
  },

  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date },
  lastLoginAt: { type: Date },
  isActive: { type: Boolean, default: true },
  isEmailVerified: { type: Boolean, default: false }
});

// 자동으로 updatedAt 갱신
userSchema.pre('save', function (next) {
  this.updatedAt = new Date();
  next();
});

const User = mongoose.model('User', userSchema);
module.exports = User;
