import mongoose from 'mongoose';

const postSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Title is required'],
      trim: true,
    },
    category: {
      type: String,
      required: [true, 'Category is required'],
      enum: ['JOB', 'HACKATHON', 'MANDATORY_REGISTRATION', 'INTERVIEW_EXPERIENCE'],
    },
    // Category Specific Fields
    company: {
      type: String,
      trim: true,
    },
    hackathonName: {
      type: String,
      trim: true,
    },
    eventName: {
      type: String,
      trim: true,
    },
    organizer: {
      type: String,
      trim: true,
    },
    jobTitle: {
      type: String,
      trim: true,
    },
    location: {
      type: String,
      trim: true,
    },
    description: {
      type: String,
      required: [true, 'Description is required'],
    },
    applicationUrl: {
      type: String,
      trim: true,
    },
    registrationUrl: {
      type: String,
      trim: true,
    },
    sourceUrl: {
      type: String,
      trim: true,
    },
    sourceType: {
      type: String,
      default: 'PLACEMENT_CELL',
    },
    deadline: {
      type: Date,
    },
    eligibility: {
      graduationYears: {
        type: [Number],
        default: [],
      },
      departments: {
        type: [String],
        default: [],
      },
      minimumCGPA: {
        type: Number,
        default: 0,
      },
      backlogsAllowed: {
        type: Number,
        default: 0,
      },
    },
    otherEligibility: {
      type: String,
      trim: true,
    },
    teamSize: {
      type: String,
      trim: true,
    },
    instructions: {
      type: String,
      trim: true,
    },
    isMandatory: {
      type: Boolean,
      default: false,
    },
    isHiringRelated: {
      type: Boolean,
      default: false,
    },
    tags: {
      type: [String],
      default: [],
    },
    author: {
      type: String,
      trim: true,
    },
    docUrl: {
      type: String,
      trim: true,
    },
    status: {
      type: String,
      enum: ['DRAFT', 'PUBLISHED'],
      default: 'DRAFT',
    },
    publishedAt: {
      type: Date,
    },
    isArchived: {
      type: Boolean,
      default: false,
    },
    archivedAt: {
      type: Date,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Virtual helper for Post Status (ACTIVE, EXPIRING SOON, EXPIRED) based on deadline and current time
postSchema.virtual('calculatedStatus').get(function () {
  if (!this.deadline) return 'ACTIVE';
  const now = new Date();
  const deadlineDate = new Date(this.deadline);
  if (now > deadlineDate) {
    return 'EXPIRED';
  }
  const diffTime = deadlineDate.getTime() - now.getTime();
  const diffDays = diffTime / (1000 * 3600 * 24);

  if (diffDays <= 2) {
    return 'EXPIRING SOON';
  }

  return 'ACTIVE';
});

// Middleware: Automatically set isMandatory to true if category is MANDATORY_REGISTRATION
postSchema.pre('save', function (next) {
  if (this.category === 'MANDATORY_REGISTRATION') {
    this.isMandatory = true;
  }
  if (this.status === 'PUBLISHED' && !this.publishedAt) {
    this.publishedAt = new Date();
  }
  next();
});

export default mongoose.model('Post', postSchema);
