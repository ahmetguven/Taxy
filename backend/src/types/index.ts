import { Request } from 'express';
import { Document } from 'mongoose';

// User Types
export enum UserRole {
  PASSENGER = 'passenger',
  DRIVER = 'driver',
  ADMIN = 'admin'
}

export enum UserStatus {
  ACTIVE = 'active',
  INACTIVE = 'inactive',
  SUSPENDED = 'suspended',
  PENDING_VERIFICATION = 'pending_verification'
}

export interface IUser extends Document {
  _id: string;
  email: string;
  password: string;
  role: UserRole;
  status: UserStatus;
  profile: IUserProfile;
  createdAt: Date;
  updatedAt: Date;
  comparePassword(candidatePassword: string): Promise<boolean>;
}

export interface IUserProfile {
  firstName: string;
  lastName: string;
  phone: string;
  avatar?: string;
  dateOfBirth?: Date;
  address?: IAddress;
  preferences?: IUserPreferences;
}

export interface IAddress {
  street: string;
  city: string;
  state: string;
  country: string;
  postalCode: string;
  coordinates?: {
    latitude: number;
    longitude: number;
  };
}

export interface IUserPreferences {
  language: string;
  currency: string;
  notifications: {
    email: boolean;
    sms: boolean;
    push: boolean;
  };
}

// Driver Types
export interface IDriver extends Document {
  _id: string;
  userId: string;
  licenseNumber: string;
  licenseExpiry: Date;
  vehicleInfo: IVehicle;
  rating: number;
  totalTrips: number;
  isAvailable: boolean;
  location?: ILocation;
  documents: IDriverDocument[];
  bankDetails?: IBankDetails;
  createdAt: Date;
  updatedAt: Date;
}

export interface IVehicle {
  make: string;
  model: string;
  year: number;
  color: string;
  licensePlate: string;
  capacity: number;
  type: VehicleType;
  features: string[];
  images: string[];
}

export enum VehicleType {
  SEDAN = 'sedan',
  SUV = 'suv',
  VAN = 'van',
  LUXURY = 'luxury',
  MINIBUS = 'minibus'
}

export interface IDriverDocument {
  type: DocumentType;
  url: string;
  verified: boolean;
  uploadedAt: Date;
}

export enum DocumentType {
  DRIVERS_LICENSE = 'drivers_license',
  VEHICLE_REGISTRATION = 'vehicle_registration',
  INSURANCE = 'insurance',
  MOT_CERTIFICATE = 'mot_certificate',
  PROFILE_PHOTO = 'profile_photo'
}

export interface IBankDetails {
  accountHolderName: string;
  accountNumber: string;
  sortCode: string;
  bankName: string;
}

// Booking Types
export interface IBooking extends Document {
  _id: string;
  passengerId: string;
  driverId?: string;
  bookingNumber: string;
  status: BookingStatus;
  pickupLocation: ILocation;
  dropoffLocation: ILocation;
  scheduledDateTime: Date;
  passengers: number;
  luggage: number;
  specialRequirements?: string;
  estimatedDuration: number;
  estimatedDistance: number;
  pricing: IPricing;
  bids: IBid[];
  selectedBid?: string;
  payment?: IPayment;
  trip?: ITrip;
  createdAt: Date;
  updatedAt: Date;
}

export enum BookingStatus {
  PENDING = 'pending',
  BIDDING_OPEN = 'bidding_open',
  DRIVER_ASSIGNED = 'driver_assigned',
  CONFIRMED = 'confirmed',
  IN_PROGRESS = 'in_progress',
  COMPLETED = 'completed',
  CANCELLED = 'cancelled'
}

export interface ILocation {
  address: string;
  coordinates: {
    latitude: number;
    longitude: number;
  };
  placeId?: string;
  airportCode?: string;
  terminal?: string;
}

export interface IPricing {
  baseFare: number;
  commission: number;
  totalAmount: number;
  currency: string;
  breakdown: IPriceBreakdown[];
}

export interface IPriceBreakdown {
  item: string;
  amount: number;
  description?: string;
}

// Bid Types
export interface IBid extends Document {
  _id: string;
  bookingId: string;
  driverId: string;
  amount: number;
  message?: string;
  estimatedArrival: number;
  validUntil: Date;
  status: BidStatus;
  createdAt: Date;
  updatedAt: Date;
}

export enum BidStatus {
  PENDING = 'pending',
  ACCEPTED = 'accepted',
  REJECTED = 'rejected',
  EXPIRED = 'expired',
  WITHDRAWN = 'withdrawn'
}

// Payment Types
export interface IPayment extends Document {
  _id: string;
  bookingId: string;
  passengerId: string;
  driverId: string;
  amount: number;
  commission: number;
  driverAmount: number;
  currency: string;
  method: PaymentMethod;
  status: PaymentStatus;
  stripePaymentIntentId?: string;
  stripeTransferId?: string;
  transactionId: string;
  createdAt: Date;
  updatedAt: Date;
}

export enum PaymentMethod {
  CARD = 'card',
  PAYPAL = 'paypal',
  APPLE_PAY = 'apple_pay',
  GOOGLE_PAY = 'google_pay'
}

export enum PaymentStatus {
  PENDING = 'pending',
  PROCESSING = 'processing',
  COMPLETED = 'completed',
  FAILED = 'failed',
  REFUNDED = 'refunded',
  PARTIALLY_REFUNDED = 'partially_refunded'
}

// Trip Types
export interface ITrip extends Document {
  _id: string;
  bookingId: string;
  driverId: string;
  passengerId: string;
  status: TripStatus;
  startTime?: Date;
  endTime?: Date;
  actualDistance?: number;
  actualDuration?: number;
  route?: IRoutePoint[];
  rating?: ITripRating;
  createdAt: Date;
  updatedAt: Date;
}

export enum TripStatus {
  SCHEDULED = 'scheduled',
  DRIVER_EN_ROUTE = 'driver_en_route',
  DRIVER_ARRIVED = 'driver_arrived',
  PASSENGER_PICKED_UP = 'passenger_picked_up',
  IN_TRANSIT = 'in_transit',
  COMPLETED = 'completed',
  CANCELLED = 'cancelled'
}

export interface IRoutePoint {
  coordinates: {
    latitude: number;
    longitude: number;
  };
  timestamp: Date;
  speed?: number;
}

export interface ITripRating {
  passengerRating?: number;
  driverRating?: number;
  passengerComment?: string;
  driverComment?: string;
  ratedAt: Date;
}

// Notification Types
export interface INotification extends Document {
  _id: string;
  userId: string;
  type: NotificationType;
  title: string;
  message: string;
  data?: any;
  read: boolean;
  createdAt: Date;
}

export enum NotificationType {
  BOOKING_CREATED = 'booking_created',
  BID_RECEIVED = 'bid_received',
  BID_ACCEPTED = 'bid_accepted',
  BID_REJECTED = 'bid_rejected',
  DRIVER_ASSIGNED = 'driver_assigned',
  TRIP_STARTED = 'trip_started',
  TRIP_COMPLETED = 'trip_completed',
  PAYMENT_COMPLETED = 'payment_completed',
  RATING_REQUEST = 'rating_request',
  SYSTEM_NOTIFICATION = 'system_notification'
}

// API Response Types
export interface ApiResponse<T = any> {
  success: boolean;
  message?: string;
  data?: T;
  error?: string;
  pagination?: {
    page: number;
    limit: number;
    total: number;
    pages: number;
  };
}

// Request Types
export interface AuthenticatedRequest extends Request {
  user?: IUser;
}

export interface PaginationQuery {
  page?: string;
  limit?: string;
  sort?: string;
  order?: 'asc' | 'desc';
}

export interface BookingQuery extends PaginationQuery {
  status?: BookingStatus;
  startDate?: string;
  endDate?: string;
  pickupLocation?: string;
  dropoffLocation?: string;
}

export interface DriverQuery extends PaginationQuery {
  available?: string;
  vehicleType?: VehicleType;
  rating?: string;
  location?: string;
  radius?: string;
}

// Socket Types
export interface SocketUser {
  userId: string;
  socketId: string;
  role: UserRole;
  location?: {
    latitude: number;
    longitude: number;
  };
}

export interface LocationUpdate {
  latitude: number;
  longitude: number;
  timestamp: Date;
}

export interface BidUpdate {
  bookingId: string;
  bid: IBid;
  action: 'created' | 'updated' | 'withdrawn';
}

export interface TripUpdate {
  tripId: string;
  status: TripStatus;
  location?: {
    latitude: number;
    longitude: number;
  };
  estimatedArrival?: number;
}