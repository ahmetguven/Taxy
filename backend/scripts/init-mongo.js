// MongoDB initialization script
// This script runs when the MongoDB container starts for the first time

// Switch to the airport_transfer database
db = db.getSiblingDB('airport_transfer');

// Create collections with validation
db.createCollection('users', {
  validator: {
    $jsonSchema: {
      bsonType: 'object',
      required: ['email', 'password', 'role', 'profile'],
      properties: {
        email: {
          bsonType: 'string',
          pattern: '^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,}$'
        },
        password: {
          bsonType: 'string',
          minLength: 6
        },
        role: {
          bsonType: 'string',
          enum: ['passenger', 'driver', 'admin']
        },
        status: {
          bsonType: 'string',
          enum: ['active', 'inactive', 'suspended', 'pending_verification']
        },
        profile: {
          bsonType: 'object',
          required: ['firstName', 'lastName', 'phone'],
          properties: {
            firstName: { bsonType: 'string', minLength: 2, maxLength: 50 },
            lastName: { bsonType: 'string', minLength: 2, maxLength: 50 },
            phone: { bsonType: 'string' }
          }
        }
      }
    }
  }
});

db.createCollection('drivers', {
  validator: {
    $jsonSchema: {
      bsonType: 'object',
      required: ['userId', 'licenseNumber', 'licenseExpiry', 'vehicleInfo'],
      properties: {
        userId: { bsonType: 'objectId' },
        licenseNumber: { bsonType: 'string', minLength: 5, maxLength: 20 },
        licenseExpiry: { bsonType: 'date' },
        rating: { bsonType: 'number', minimum: 0, maximum: 5 },
        totalTrips: { bsonType: 'number', minimum: 0 },
        isAvailable: { bsonType: 'bool' },
        vehicleInfo: {
          bsonType: 'object',
          required: ['make', 'model', 'year', 'color', 'licensePlate', 'capacity', 'type'],
          properties: {
            make: { bsonType: 'string' },
            model: { bsonType: 'string' },
            year: { bsonType: 'number', minimum: 2000 },
            color: { bsonType: 'string' },
            licensePlate: { bsonType: 'string' },
            capacity: { bsonType: 'number', minimum: 1, maximum: 8 },
            type: {
              bsonType: 'string',
              enum: ['sedan', 'suv', 'van', 'luxury', 'minibus']
            }
          }
        }
      }
    }
  }
});

db.createCollection('bookings', {
  validator: {
    $jsonSchema: {
      bsonType: 'object',
      required: ['passengerId', 'bookingNumber', 'pickupLocation', 'dropoffLocation', 'scheduledDateTime', 'passengers', 'estimatedDuration', 'estimatedDistance', 'pricing'],
      properties: {
        passengerId: { bsonType: 'objectId' },
        driverId: { bsonType: 'objectId' },
        bookingNumber: { bsonType: 'string' },
        status: {
          bsonType: 'string',
          enum: ['pending', 'bidding_open', 'driver_assigned', 'confirmed', 'in_progress', 'completed', 'cancelled']
        },
        passengers: { bsonType: 'number', minimum: 1, maximum: 8 },
        luggage: { bsonType: 'number', minimum: 0 },
        estimatedDuration: { bsonType: 'number', minimum: 1 },
        estimatedDistance: { bsonType: 'number', minimum: 0.1 },
        scheduledDateTime: { bsonType: 'date' },
        pickupLocation: {
          bsonType: 'object',
          required: ['address', 'coordinates'],
          properties: {
            address: { bsonType: 'string' },
            coordinates: {
              bsonType: 'object',
              required: ['latitude', 'longitude'],
              properties: {
                latitude: { bsonType: 'number', minimum: -90, maximum: 90 },
                longitude: { bsonType: 'number', minimum: -180, maximum: 180 }
              }
            }
          }
        },
        dropoffLocation: {
          bsonType: 'object',
          required: ['address', 'coordinates'],
          properties: {
            address: { bsonType: 'string' },
            coordinates: {
              bsonType: 'object',
              required: ['latitude', 'longitude'],
              properties: {
                latitude: { bsonType: 'number', minimum: -90, maximum: 90 },
                longitude: { bsonType: 'number', minimum: -180, maximum: 180 }
              }
            }
          }
        },
        pricing: {
          bsonType: 'object',
          required: ['baseFare', 'commission', 'totalAmount', 'currency'],
          properties: {
            baseFare: { bsonType: 'number', minimum: 0 },
            commission: { bsonType: 'number', minimum: 0 },
            totalAmount: { bsonType: 'number', minimum: 0 },
            currency: { bsonType: 'string' }
          }
        }
      }
    }
  }
});

db.createCollection('bids', {
  validator: {
    $jsonSchema: {
      bsonType: 'object',
      required: ['bookingId', 'driverId', 'amount', 'estimatedArrival', 'validUntil'],
      properties: {
        bookingId: { bsonType: 'objectId' },
        driverId: { bsonType: 'objectId' },
        amount: { bsonType: 'number', minimum: 0 },
        estimatedArrival: { bsonType: 'number', minimum: 1 },
        validUntil: { bsonType: 'date' },
        status: {
          bsonType: 'string',
          enum: ['pending', 'accepted', 'rejected', 'expired', 'withdrawn']
        }
      }
    }
  }
});

db.createCollection('payments', {
  validator: {
    $jsonSchema: {
      bsonType: 'object',
      required: ['bookingId', 'passengerId', 'driverId', 'amount', 'commission', 'driverAmount', 'currency', 'method', 'transactionId'],
      properties: {
        bookingId: { bsonType: 'objectId' },
        passengerId: { bsonType: 'objectId' },
        driverId: { bsonType: 'objectId' },
        amount: { bsonType: 'number', minimum: 0 },
        commission: { bsonType: 'number', minimum: 0 },
        driverAmount: { bsonType: 'number', minimum: 0 },
        currency: { bsonType: 'string' },
        method: {
          bsonType: 'string',
          enum: ['card', 'paypal', 'apple_pay', 'google_pay']
        },
        status: {
          bsonType: 'string',
          enum: ['pending', 'processing', 'completed', 'failed', 'refunded', 'partially_refunded']
        },
        transactionId: { bsonType: 'string' }
      }
    }
  }
});

db.createCollection('trips', {
  validator: {
    $jsonSchema: {
      bsonType: 'object',
      required: ['bookingId', 'driverId', 'passengerId'],
      properties: {
        bookingId: { bsonType: 'objectId' },
        driverId: { bsonType: 'objectId' },
        passengerId: { bsonType: 'objectId' },
        status: {
          bsonType: 'string',
          enum: ['scheduled', 'driver_en_route', 'driver_arrived', 'passenger_picked_up', 'in_transit', 'completed', 'cancelled']
        },
        startTime: { bsonType: 'date' },
        endTime: { bsonType: 'date' },
        actualDistance: { bsonType: 'number', minimum: 0 },
        actualDuration: { bsonType: 'number', minimum: 0 }
      }
    }
  }
});

db.createCollection('notifications', {
  validator: {
    $jsonSchema: {
      bsonType: 'object',
      required: ['userId', 'type', 'title', 'message'],
      properties: {
        userId: { bsonType: 'objectId' },
        type: {
          bsonType: 'string',
          enum: ['booking_created', 'bid_received', 'bid_accepted', 'bid_rejected', 'driver_assigned', 'trip_started', 'trip_completed', 'payment_completed', 'rating_request', 'system_notification']
        },
        title: { bsonType: 'string', maxLength: 100 },
        message: { bsonType: 'string', maxLength: 500 },
        read: { bsonType: 'bool' }
      }
    }
  }
});

// Create indexes for better performance
// Users indexes
db.users.createIndex({ email: 1 }, { unique: true });
db.users.createIndex({ 'profile.phone': 1 }, { unique: true });
db.users.createIndex({ role: 1, status: 1 });

// Drivers indexes
db.drivers.createIndex({ userId: 1 }, { unique: true });
db.drivers.createIndex({ licenseNumber: 1 }, { unique: true });
db.drivers.createIndex({ 'vehicleInfo.licensePlate': 1 }, { unique: true });
db.drivers.createIndex({ isAvailable: 1 });
db.drivers.createIndex({ 'location.coordinates': '2dsphere' });
db.drivers.createIndex({ rating: -1 });

// Bookings indexes
db.bookings.createIndex({ passengerId: 1 });
db.bookings.createIndex({ driverId: 1 });
db.bookings.createIndex({ bookingNumber: 1 }, { unique: true });
db.bookings.createIndex({ status: 1 });
db.bookings.createIndex({ scheduledDateTime: 1 });
db.bookings.createIndex({ createdAt: -1 });
db.bookings.createIndex({ 'pickupLocation.coordinates': '2dsphere' });
db.bookings.createIndex({ 'dropoffLocation.coordinates': '2dsphere' });

// Bids indexes
db.bids.createIndex({ bookingId: 1 });
db.bids.createIndex({ driverId: 1 });
db.bids.createIndex({ bookingId: 1, driverId: 1 }, { unique: true });
db.bids.createIndex({ status: 1 });
db.bids.createIndex({ validUntil: 1 });
db.bids.createIndex({ amount: 1 });

// Payments indexes
db.payments.createIndex({ bookingId: 1 }, { unique: true });
db.payments.createIndex({ passengerId: 1 });
db.payments.createIndex({ driverId: 1 });
db.payments.createIndex({ status: 1 });
db.payments.createIndex({ transactionId: 1 }, { unique: true });

// Trips indexes
db.trips.createIndex({ bookingId: 1 }, { unique: true });
db.trips.createIndex({ driverId: 1 });
db.trips.createIndex({ passengerId: 1 });
db.trips.createIndex({ status: 1 });

// Notifications indexes
db.notifications.createIndex({ userId: 1 });
db.notifications.createIndex({ userId: 1, read: 1 });
db.notifications.createIndex({ createdAt: -1 });

// Create admin user
db.users.insertOne({
  email: 'admin@airporttransfer.com',
  password: '$2a$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LewdBPj6hsxq1Kcaa', // password: admin123
  role: 'admin',
  status: 'active',
  profile: {
    firstName: 'System',
    lastName: 'Administrator',
    phone: '+44 7000 000000',
    preferences: {
      language: 'en',
      currency: 'GBP',
      notifications: {
        email: true,
        sms: false,
        push: true
      }
    }
  },
  createdAt: new Date(),
  updatedAt: new Date()
});

print('MongoDB initialization completed successfully!');
print('Collections created with validation rules and indexes.');
print('Admin user created with email: admin@airporttransfer.com and password: admin123');