import mongoose, { Schema } from 'mongoose';
import { ITrip, TripStatus } from '@/types';

const routePointSchema = new Schema({
  coordinates: {
    latitude: { type: Number, required: true, min: -90, max: 90 },
    longitude: { type: Number, required: true, min: -180, max: 180 }
  },
  timestamp: { type: Date, required: true, default: Date.now },
  speed: { type: Number, min: 0 } // km/h
}, { _id: false });

const tripRatingSchema = new Schema({
  passengerRating: { type: Number, min: 1, max: 5 },
  driverRating: { type: Number, min: 1, max: 5 },
  passengerComment: { type: String, maxlength: 500 },
  driverComment: { type: String, maxlength: 500 },
  ratedAt: { type: Date, default: Date.now }
}, { _id: false });

const tripSchema = new Schema<ITrip>({
  bookingId: {
    type: Schema.Types.ObjectId,
    ref: 'Booking',
    required: true,
    unique: true
  },
  driverId: {
    type: Schema.Types.ObjectId,
    ref: 'Driver',
    required: true
  },
  passengerId: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  status: {
    type: String,
    enum: Object.values(TripStatus),
    default: TripStatus.SCHEDULED
  },
  startTime: {
    type: Date
  },
  endTime: {
    type: Date
  },
  actualDistance: {
    type: Number, // in kilometers
    min: 0
  },
  actualDuration: {
    type: Number, // in minutes
    min: 0
  },
  route: [routePointSchema],
  rating: tripRatingSchema
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Indexes
tripSchema.index({ bookingId: 1 });
tripSchema.index({ driverId: 1 });
tripSchema.index({ passengerId: 1 });
tripSchema.index({ status: 1 });
tripSchema.index({ startTime: 1 });
tripSchema.index({ endTime: 1 });
tripSchema.index({ createdAt: -1 });

// Virtual for duration in minutes
tripSchema.virtual('durationMinutes').get(function() {
  if (this.startTime && this.endTime) {
    return Math.round((this.endTime.getTime() - this.startTime.getTime()) / (1000 * 60));
  }
  return null;
});

// Virtual for is completed
tripSchema.virtual('isCompleted').get(function() {
  return this.status === TripStatus.COMPLETED;
});

// Virtual for is active
tripSchema.virtual('isActive').get(function() {
  return [
    TripStatus.DRIVER_EN_ROUTE,
    TripStatus.DRIVER_ARRIVED,
    TripStatus.PASSENGER_PICKED_UP,
    TripStatus.IN_TRANSIT
  ].includes(this.status);
});

// Virtual for is rated
tripSchema.virtual('isRated').get(function() {
  return this.rating && (this.rating.passengerRating || this.rating.driverRating);
});

// Virtual for average speed
tripSchema.virtual('averageSpeed').get(function() {
  if (this.actualDistance && this.actualDuration) {
    return Number(((this.actualDistance / this.actualDuration) * 60).toFixed(2)); // km/h
  }
  return null;
});

// Static method to find trips by driver
tripSchema.statics.findByDriver = function(driverId: string) {
  return this.find({ driverId })
    .populate('bookingId', 'bookingNumber pickupLocation dropoffLocation scheduledDateTime')
    .populate('passengerId', 'profile.firstName profile.lastName profile.phone profile.avatar')
    .sort({ createdAt: -1 });
};

// Static method to find trips by passenger
tripSchema.statics.findByPassenger = function(passengerId: string) {
  return this.find({ passengerId })
    .populate('bookingId', 'bookingNumber pickupLocation dropoffLocation scheduledDateTime')
    .populate('driverId', 'userId vehicleInfo rating')
    .populate({
      path: 'driverId',
      populate: {
        path: 'userId',
        select: 'profile.firstName profile.lastName profile.phone profile.avatar'
      }
    })
    .sort({ createdAt: -1 });
};

// Static method to find active trips
tripSchema.statics.findActive = function() {
  return this.find({
    status: {
      $in: [
        TripStatus.DRIVER_EN_ROUTE,
        TripStatus.DRIVER_ARRIVED,
        TripStatus.PASSENGER_PICKED_UP,
        TripStatus.IN_TRANSIT
      ]
    }
  })
  .populate('driverId', 'userId vehicleInfo location')
  .populate('passengerId', 'profile.firstName profile.lastName profile.phone');
};

// Static method to find completed trips
tripSchema.statics.findCompleted = function() {
  return this.find({ status: TripStatus.COMPLETED });
};

// Instance method to start trip
tripSchema.methods.start = function() {
  this.status = TripStatus.DRIVER_EN_ROUTE;
  this.startTime = new Date();
  return this.save();
};

// Instance method to mark driver arrived
tripSchema.methods.driverArrived = function() {
  this.status = TripStatus.DRIVER_ARRIVED;
  return this.save();
};

// Instance method to pick up passenger
tripSchema.methods.pickupPassenger = function() {
  this.status = TripStatus.PASSENGER_PICKED_UP;
  return this.save();
};

// Instance method to start transit
tripSchema.methods.startTransit = function() {
  this.status = TripStatus.IN_TRANSIT;
  return this.save();
};

// Instance method to complete trip
tripSchema.methods.complete = function(actualDistance?: number, actualDuration?: number) {
  this.status = TripStatus.COMPLETED;
  this.endTime = new Date();
  
  if (actualDistance) {
    this.actualDistance = actualDistance;
  }
  
  if (actualDuration) {
    this.actualDuration = actualDuration;
  } else if (this.startTime) {
    this.actualDuration = Math.round((this.endTime.getTime() - this.startTime.getTime()) / (1000 * 60));
  }
  
  return this.save();
};

// Instance method to cancel trip
tripSchema.methods.cancel = function() {
  this.status = TripStatus.CANCELLED;
  return this.save();
};

// Instance method to add route point
tripSchema.methods.addRoutePoint = function(latitude: number, longitude: number, speed?: number) {
  this.route.push({
    coordinates: { latitude, longitude },
    timestamp: new Date(),
    speed
  });
  return this.save();
};

// Instance method to rate trip
tripSchema.methods.rateTrip = function(
  rating: number,
  comment: string,
  raterRole: 'passenger' | 'driver'
) {
  if (!this.rating) {
    this.rating = { ratedAt: new Date() };
  }
  
  if (raterRole === 'passenger') {
    this.rating.passengerRating = rating;
    this.rating.passengerComment = comment;
  } else {
    this.rating.driverRating = rating;
    this.rating.driverComment = comment;
  }
  
  return this.save();
};

export const Trip = mongoose.model<ITrip>('Trip', tripSchema);