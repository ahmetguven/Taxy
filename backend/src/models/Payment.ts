import mongoose, { Schema } from 'mongoose';
import { IPayment, PaymentMethod, PaymentStatus } from '@/types';
import { v4 as uuidv4 } from 'uuid';

const paymentSchema = new Schema<IPayment>({
  bookingId: {
    type: Schema.Types.ObjectId,
    ref: 'Booking',
    required: true,
    unique: true
  },
  passengerId: {
    type: Schema.Types.ObjectId,
    ref: 'User',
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
  commission: {
    type: Number,
    required: true,
    min: 0,
    default: 20
  },
  driverAmount: {
    type: Number,
    required: true,
    min: 0
  },
  currency: {
    type: String,
    required: true,
    default: 'GBP',
    uppercase: true
  },
  method: {
    type: String,
    enum: Object.values(PaymentMethod),
    required: true
  },
  status: {
    type: String,
    enum: Object.values(PaymentStatus),
    default: PaymentStatus.PENDING
  },
  stripePaymentIntentId: {
    type: String,
    sparse: true
  },
  stripeTransferId: {
    type: String,
    sparse: true
  },
  transactionId: {
    type: String,
    required: true,
    unique: true
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Indexes
paymentSchema.index({ bookingId: 1 });
paymentSchema.index({ passengerId: 1 });
paymentSchema.index({ driverId: 1 });
paymentSchema.index({ status: 1 });
paymentSchema.index({ transactionId: 1 });
paymentSchema.index({ stripePaymentIntentId: 1 });
paymentSchema.index({ createdAt: -1 });

// Virtual for commission percentage
paymentSchema.virtual('commissionPercentage').get(function() {
  return this.amount > 0 ? ((this.commission / this.amount) * 100).toFixed(2) : 0;
});

// Virtual for is refundable
paymentSchema.virtual('isRefundable').get(function() {
  return this.status === PaymentStatus.COMPLETED;
});

// Pre-save middleware to generate transaction ID
paymentSchema.pre('save', function(next) {
  if (this.isNew && !this.transactionId) {
    this.transactionId = `TXN_${uuidv4().replace(/-/g, '').toUpperCase()}`;
  }
  next();
});

// Pre-save middleware to calculate driver amount
paymentSchema.pre('save', function(next) {
  if (this.isModified('amount') || this.isModified('commission') || this.isNew) {
    this.driverAmount = this.amount - this.commission;
  }
  next();
});

// Static method to find payments by passenger
paymentSchema.statics.findByPassenger = function(passengerId: string) {
  return this.find({ passengerId })
    .populate('bookingId', 'bookingNumber pickupLocation dropoffLocation scheduledDateTime')
    .populate('driverId', 'userId vehicleInfo')
    .sort({ createdAt: -1 });
};

// Static method to find payments by driver
paymentSchema.statics.findByDriver = function(driverId: string) {
  return this.find({ driverId })
    .populate('bookingId', 'bookingNumber pickupLocation dropoffLocation scheduledDateTime')
    .populate('passengerId', 'profile.firstName profile.lastName')
    .sort({ createdAt: -1 });
};

// Static method to find completed payments
paymentSchema.statics.findCompleted = function() {
  return this.find({ status: PaymentStatus.COMPLETED });
};

// Static method to find pending payments
paymentSchema.statics.findPending = function() {
  return this.find({ status: PaymentStatus.PENDING });
};

// Static method to get payment statistics
paymentSchema.statics.getStatistics = async function(startDate?: Date, endDate?: Date) {
  const match: any = { status: PaymentStatus.COMPLETED };
  
  if (startDate && endDate) {
    match.createdAt = { $gte: startDate, $lte: endDate };
  }
  
  const stats = await this.aggregate([
    { $match: match },
    {
      $group: {
        _id: null,
        totalRevenue: { $sum: '$amount' },
        totalCommission: { $sum: '$commission' },
        totalDriverEarnings: { $sum: '$driverAmount' },
        totalTransactions: { $sum: 1 },
        averageTransactionAmount: { $avg: '$amount' }
      }
    }
  ]);
  
  return stats[0] || {
    totalRevenue: 0,
    totalCommission: 0,
    totalDriverEarnings: 0,
    totalTransactions: 0,
    averageTransactionAmount: 0
  };
};

// Instance method to mark as completed
paymentSchema.methods.markCompleted = function(stripePaymentIntentId?: string) {
  this.status = PaymentStatus.COMPLETED;
  if (stripePaymentIntentId) {
    this.stripePaymentIntentId = stripePaymentIntentId;
  }
  return this.save();
};

// Instance method to mark as failed
paymentSchema.methods.markFailed = function() {
  this.status = PaymentStatus.FAILED;
  return this.save();
};

// Instance method to process refund
paymentSchema.methods.processRefund = function(refundAmount?: number) {
  const amount = refundAmount || this.amount;
  
  if (amount === this.amount) {
    this.status = PaymentStatus.REFUNDED;
  } else {
    this.status = PaymentStatus.PARTIALLY_REFUNDED;
  }
  
  return this.save();
};

// Instance method to transfer to driver
paymentSchema.methods.transferToDriver = function(stripeTransferId: string) {
  this.stripeTransferId = stripeTransferId;
  return this.save();
};

export const Payment = mongoose.model<IPayment>('Payment', paymentSchema);