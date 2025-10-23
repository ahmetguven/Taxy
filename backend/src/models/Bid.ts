import mongoose, { Schema } from 'mongoose';
import { IBid, BidStatus } from '@/types';

const bidSchema = new Schema<IBid>({
  bookingId: {
    type: Schema.Types.ObjectId,
    ref: 'Booking',
    required: true
  },
  driverId: {
    type: Schema.Types.ObjectId,
    ref: 'Driver',
    required: true
  },
  amount: {
    type: Number,
    required: true,
    min: 0
  },
  message: {
    type: String,
    maxlength: 500
  },
  estimatedArrival: {
    type: Number, // in minutes
    required: true,
    min: 1
  },
  validUntil: {
    type: Date,
    required: true,
    validate: {
      validator: function(date: Date) {
        return date > new Date();
      },
      message: 'Bid validity must be in the future'
    }
  },
  status: {
    type: String,
    enum: Object.values(BidStatus),
    default: BidStatus.PENDING
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Indexes
bidSchema.index({ bookingId: 1 });
bidSchema.index({ driverId: 1 });
bidSchema.index({ status: 1 });
bidSchema.index({ validUntil: 1 });
bidSchema.index({ createdAt: -1 });
bidSchema.index({ amount: 1 });

// Compound indexes
bidSchema.index({ bookingId: 1, driverId: 1 }, { unique: true }); // One bid per driver per booking
bidSchema.index({ bookingId: 1, status: 1 });
bidSchema.index({ driverId: 1, status: 1 });

// Virtual for is expired
bidSchema.virtual('isExpired').get(function() {
  return new Date() > this.validUntil;
});

// Virtual for time remaining
bidSchema.virtual('timeRemaining').get(function() {
  const now = new Date();
  const remaining = this.validUntil.getTime() - now.getTime();
  return Math.max(0, remaining);
});

// Virtual for total amount with commission
bidSchema.virtual('totalAmountWithCommission').get(function() {
  return this.amount + 20; // £20 commission
});

// Pre-save middleware to set default validUntil
bidSchema.pre('save', function(next) {
  if (this.isNew && !this.validUntil) {
    // Default validity: 30 minutes from creation
    this.validUntil = new Date(Date.now() + 30 * 60 * 1000);
  }
  next();
});

// Pre-save middleware to check if bid is expired
bidSchema.pre('save', function(next) {
  if (this.isExpired && this.status === BidStatus.PENDING) {
    this.status = BidStatus.EXPIRED;
  }
  next();
});

// Static method to find bids by booking
bidSchema.statics.findByBooking = function(bookingId: string) {
  return this.find({ bookingId })
    .populate('driverId', 'userId vehicleInfo rating totalTrips')
    .populate({
      path: 'driverId',
      populate: {
        path: 'userId',
        select: 'profile.firstName profile.lastName profile.phone profile.avatar'
      }
    })
    .sort({ amount: 1, createdAt: 1 }); // Sort by amount (lowest first), then by time
};

// Static method to find bids by driver
bidSchema.statics.findByDriver = function(driverId: string) {
  return this.find({ driverId })
    .populate('bookingId', 'bookingNumber pickupLocation dropoffLocation scheduledDateTime status')
    .sort({ createdAt: -1 });
};

// Static method to find active bids
bidSchema.statics.findActive = function() {
  return this.find({
    status: BidStatus.PENDING,
    validUntil: { $gt: new Date() }
  });
};

// Static method to expire old bids
bidSchema.statics.expireOldBids = async function() {
  const result = await this.updateMany(
    {
      status: BidStatus.PENDING,
      validUntil: { $lt: new Date() }
    },
    {
      $set: { status: BidStatus.EXPIRED }
    }
  );
  return result;
};

// Instance method to accept bid
bidSchema.methods.accept = function() {
  this.status = BidStatus.ACCEPTED;
  return this.save();
};

// Instance method to reject bid
bidSchema.methods.reject = function() {
  this.status = BidStatus.REJECTED;
  return this.save();
};

// Instance method to withdraw bid
bidSchema.methods.withdraw = function() {
  if (this.status === BidStatus.PENDING) {
    this.status = BidStatus.WITHDRAWN;
    return this.save();
  }
  throw new Error('Can only withdraw pending bids');
};

// Instance method to extend validity
bidSchema.methods.extendValidity = function(minutes: number = 30) {
  if (this.status === BidStatus.PENDING) {
    this.validUntil = new Date(Date.now() + minutes * 60 * 1000);
    return this.save();
  }
  throw new Error('Can only extend validity of pending bids');
};

export const Bid = mongoose.model<IBid>('Bid', bidSchema);