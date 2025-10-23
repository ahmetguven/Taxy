import mongoose, { Schema } from 'mongoose';
import { IDriver, VehicleType, DocumentType } from '@/types';

const vehicleSchema = new Schema({
  make: { type: String, required: true },
  model: { type: String, required: true },
  year: { type: Number, required: true, min: 2000 },
  color: { type: String, required: true },
  licensePlate: { type: String, required: true, unique: true },
  capacity: { type: Number, required: true, min: 1, max: 8 },
  type: {
    type: String,
    enum: Object.values(VehicleType),
    required: true
  },
  features: [{ type: String }],
  images: [{ type: String }]
}, { _id: false });

const driverDocumentSchema = new Schema({
  type: {
    type: String,
    enum: Object.values(DocumentType),
    required: true
  },
  url: { type: String, required: true },
  verified: { type: Boolean, default: false },
  uploadedAt: { type: Date, default: Date.now }
}, { _id: false });

const bankDetailsSchema = new Schema({
  accountHolderName: { type: String, required: true },
  accountNumber: { type: String, required: true },
  sortCode: { type: String, required: true, match: /^\d{2}-\d{2}-\d{2}$/ },
  bankName: { type: String, required: true }
}, { _id: false });

const locationSchema = new Schema({
  coordinates: {
    latitude: { type: Number, required: true, min: -90, max: 90 },
    longitude: { type: Number, required: true, min: -180, max: 180 }
  },
  address: { type: String },
  updatedAt: { type: Date, default: Date.now }
}, { _id: false });

const driverSchema = new Schema<IDriver>({
  userId: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    unique: true
  },
  licenseNumber: {
    type: String,
    required: [true, 'License number is required'],
    unique: true,
    uppercase: true
  },
  licenseExpiry: {
    type: Date,
    required: [true, 'License expiry date is required'],
    validate: {
      validator: function(date: Date) {
        return date > new Date();
      },
      message: 'License expiry date must be in the future'
    }
  },
  vehicleInfo: {
    type: vehicleSchema,
    required: true
  },
  rating: {
    type: Number,
    default: 0,
    min: 0,
    max: 5
  },
  totalTrips: {
    type: Number,
    default: 0,
    min: 0
  },
  isAvailable: {
    type: Boolean,
    default: false
  },
  location: locationSchema,
  documents: [driverDocumentSchema],
  bankDetails: bankDetailsSchema
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Indexes
driverSchema.index({ userId: 1 });
driverSchema.index({ licenseNumber: 1 });
driverSchema.index({ 'vehicleInfo.licensePlate': 1 });
driverSchema.index({ isAvailable: 1 });
driverSchema.index({ 'location.coordinates': '2dsphere' });
driverSchema.index({ rating: -1 });
driverSchema.index({ totalTrips: -1 });

// Virtual for verification status
driverSchema.virtual('isVerified').get(function() {
  const requiredDocs = [
    DocumentType.DRIVERS_LICENSE,
    DocumentType.VEHICLE_REGISTRATION,
    DocumentType.INSURANCE,
    DocumentType.PROFILE_PHOTO
  ];
  
  return requiredDocs.every(docType => 
    this.documents.some(doc => doc.type === docType && doc.verified)
  );
});

// Virtual for average rating
driverSchema.virtual('averageRating').get(function() {
  return this.totalTrips > 0 ? Number((this.rating / this.totalTrips).toFixed(1)) : 0;
});

// Static method to find available drivers near location
driverSchema.statics.findNearby = function(
  latitude: number, 
  longitude: number, 
  maxDistance: number = 10000 // 10km default
) {
  return this.find({
    isAvailable: true,
    'location.coordinates': {
      $near: {
        $geometry: {
          type: 'Point',
          coordinates: [longitude, latitude]
        },
        $maxDistance: maxDistance
      }
    }
  }).populate('userId', 'profile.firstName profile.lastName profile.phone profile.avatar');
};

// Static method to find by vehicle type
driverSchema.statics.findByVehicleType = function(vehicleType: VehicleType) {
  return this.find({ 
    'vehicleInfo.type': vehicleType,
    isAvailable: true 
  }).populate('userId', 'profile.firstName profile.lastName profile.phone profile.avatar');
};

// Instance method to update location
driverSchema.methods.updateLocation = function(latitude: number, longitude: number, address?: string) {
  this.location = {
    coordinates: { latitude, longitude },
    address,
    updatedAt: new Date()
  };
  return this.save();
};

// Instance method to toggle availability
driverSchema.methods.toggleAvailability = function() {
  this.isAvailable = !this.isAvailable;
  return this.save();
};

export const Driver = mongoose.model<IDriver>('Driver', driverSchema);