import mongoose, { Schema } from 'mongoose';
import { IBooking, BookingStatus } from '@/types';
import { config } from '@/config';

const locationSchema = new Schema({
  address: { type: String, required: true },
  coordinates: {
    latitude: { type: Number, required: true, min: -90, max: 90 },
    longitude: { type: Number, required: true, min: -180, max: 180 }
  },
  placeId: { type: String },
  airportCode: { type: String, uppercase: true },
  terminal: { type: String }
}, { _id: false });

const priceBreakdownSchema = new Schema({
  item: { type: String, required: true },
  amount: { type: Number, required: true },
  description: { type: String }
}, { _id: false });

const pricingSchema = new Schema({
  baseFare: { type: Number, required: true, min: 0 },
  commission: { type: Number, required: true, default: config.COMMISSION_AMOUNT },
  totalAmount: { type: Number, required: true, min: 0 },
  currency: { type: String, required: true, default: config.COMMISSION_CURRENCY },
  breakdown: [priceBreakdownSchema]
}, { _id: false });

const bookingSchema = new Schema<IBooking>({
  passengerId: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  driverId: {
    type: Schema.Types.ObjectId,
    ref: 'Driver'
  },
  bookingNumber: {
    type: String,
    required: true,
    unique: true
  },
  status: {
    type: String,
    enum: Object.values(BookingStatus),
    default: BookingStatus.PENDING
  },
  pickupLocation: {
    type: locationSchema,
    required: true
  },
  dropoffLocation: {
    type: locationSchema,
    required: true
  },
  scheduledDateTime: {
    type: Date,
    required: true,
    validate: {
      validator: function(date: Date) {
        return date > new Date();
      },
      message: 'Scheduled date and time must be in the future'
    }
  },
  passengers: {
    type: Number,
    required: true,
    min: 1,
    max: 8
  },
  luggage: {
    type: Number,
    default: 0,
    min: 0
  },
  specialRequirements: {
    type: String,
    maxlength: 500
  },
  estimatedDuration: {
    type: Number, // in minutes
    required: true,
    min: 1
  },
  estimatedDistance: {
    type: Number, // in kilometers
    required: true,
    min: 0.1
  },
  pricing: {
    type: pricingSchema,
    required: true
  },
  bids: [{
    type: Schema.Types.ObjectId,
    ref: 'Bid'
  }],
  selectedBid: {
    type: Schema.Types.ObjectId,
    ref: 'Bid'
  },
  payment: {
    type: Schema.Types.ObjectId,
    ref: 'Payment'
  },
  trip: {
    type: Schema.Types.ObjectId,
    ref: 'Trip'
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Indexes
bookingSchema.index({ passengerId: 1 });
bookingSchema.index({ driverId: 1 });
bookingSchema.index({ bookingNumber: 1 });
bookingSchema.index({ status: 1 });
bookingSchema.index({ scheduledDateTime: 1 });
bookingSchema.index({ createdAt: -1 });
bookingSchema.index({ 'pickupLocation.coordinates': '2dsphere' });
bookingSchema.index({ 'dropoffLocation.coordinates': '2dsphere' });

// Virtual for time until pickup
bookingSchema.virtual('timeUntilPickup').get(function() {
  const now = new Date();
  const scheduled = new Date(this.scheduledDateTime);
  return Math.max(0, scheduled.getTime() - now.getTime());
});

// Virtual for is expired
bookingSchema.virtual('isExpired').get(function() {
  const now = new Date();
  const scheduled = new Date(this.scheduledDateTime);
  return scheduled < now && this.status === BookingStatus.PENDING;
});

// Virtual for bid count
bookingSchema.virtual('bidCount').get(function() {
  return this.bids ? this.bids.length : 0;
});

// Pre-save middleware to generate booking number
bookingSchema.pre('save', async function(next) {
  if (this.isNew && !this.bookingNumber) {
    const date = new Date();
    const year = date.getFullYear().toString().slice(-2);
    const month = (date.getMonth() + 1).toString().padStart(2, '0');
    const day = date.getDate().toString().padStart(2, '0');
    
    // Find the last booking of today
    const todayStart = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    const todayEnd = new Date(todayStart);
    todayEnd.setDate(todayEnd.getDate() + 1);
    
    const lastBooking = await this.constructor.findOne({
      createdAt: { $gte: todayStart, $lt: todayEnd }
    }).sort({ createdAt: -1 });
    
    let sequence = 1;
    if (lastBooking && lastBooking.bookingNumber) {
      const lastSequence = parseInt(lastBooking.bookingNumber.slice(-4));
      sequence = lastSequence + 1;
    }
    
    this.bookingNumber = `AT${year}${month}${day}${sequence.toString().padStart(4, '0')}`;
  }
  next();
});

// Pre-save middleware to calculate total amount with commission
bookingSchema.pre('save', function(next) {
  if (this.isModified('pricing.baseFare') || this.isNew) {
    this.pricing.totalAmount = this.pricing.baseFare + this.pricing.commission;
  }
  next();
});

// Static method to find bookings by passenger
bookingSchema.statics.findByPassenger = function(passengerId: string) {
  return this.find({ passengerId })
    .populate('driverId', 'userId vehicleInfo rating')
    .populate('selectedBid')
    .sort({ createdAt: -1 });
};

// Static method to find bookings by driver
bookingSchema.statics.findByDriver = function(driverId: string) {
  return this.find({ driverId })
    .populate('passengerId', 'profile.firstName profile.lastName profile.phone')
    .populate('selectedBid')
    .sort({ createdAt: -1 });
};

// Static method to find open bookings for bidding
bookingSchema.statics.findOpenForBidding = function(driverLocation?: { latitude: number; longitude: number }, maxDistance?: number) {
  const query: any = {
    status: BookingStatus.BIDDING_OPEN,
    scheduledDateTime: { $gt: new Date() }
  };
  
  if (driverLocation && maxDistance) {
    query['pickupLocation.coordinates'] = {
      $near: {
        $geometry: {
          type: 'Point',
          coordinates: [driverLocation.longitude, driverLocation.latitude]
        },
        $maxDistance: maxDistance
      }
    };
  }
  
  return this.find(query)
    .populate('passengerId', 'profile.firstName profile.lastName profile.phone')
    .populate('bids')
    .sort({ createdAt: -1 });
};

// Instance method to add bid
bookingSchema.methods.addBid = function(bidId: string) {
  if (!this.bids.includes(bidId)) {
    this.bids.push(bidId);
    if (this.status === BookingStatus.PENDING) {
      this.status = BookingStatus.BIDDING_OPEN;
    }
  }
  return this.save();
};

// Instance method to select bid
bookingSchema.methods.selectBid = function(bidId: string, driverId: string) {
  this.selectedBid = bidId;
  this.driverId = driverId;
  this.status = BookingStatus.DRIVER_ASSIGNED;
  return this.save();
};

// Instance method to confirm booking
bookingSchema.methods.confirm = function() {
  this.status = BookingStatus.CONFIRMED;
  return this.save();
};

// Instance method to cancel booking
bookingSchema.methods.cancel = function() {
  this.status = BookingStatus.CANCELLED;
  return this.save();
};

export const Booking = mongoose.model<IBooking>('Booking', bookingSchema);