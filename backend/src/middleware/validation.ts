import { Request, Response, NextFunction } from 'express';
import { body, param, query, validationResult, ValidationChain } from 'express-validator';
import { UserRole, VehicleType, BookingStatus, PaymentMethod } from '@/types';

// Generic validation error handler
export const handleValidationErrors = (
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  const errors = validationResult(req);
  
  if (!errors.isEmpty()) {
    res.status(400).json({
      success: false,
      error: 'Validation failed',
      details: errors.array()
    });
    return;
  }
  
  next();
};

// User validation rules
export const validateUserRegistration: ValidationChain[] = [
  body('email')
    .isEmail()
    .normalizeEmail()
    .withMessage('Please provide a valid email'),
  body('password')
    .isLength({ min: 6 })
    .withMessage('Password must be at least 6 characters long'),
  body('role')
    .isIn(Object.values(UserRole))
    .withMessage('Invalid user role'),
  body('profile.firstName')
    .trim()
    .isLength({ min: 2, max: 50 })
    .withMessage('First name must be between 2 and 50 characters'),
  body('profile.lastName')
    .trim()
    .isLength({ min: 2, max: 50 })
    .withMessage('Last name must be between 2 and 50 characters'),
  body('profile.phone')
    .isMobilePhone('en-GB')
    .withMessage('Please provide a valid UK phone number')
];

export const validateUserLogin: ValidationChain[] = [
  body('email')
    .isEmail()
    .normalizeEmail()
    .withMessage('Please provide a valid email'),
  body('password')
    .notEmpty()
    .withMessage('Password is required')
];

export const validateUserUpdate: ValidationChain[] = [
  body('profile.firstName')
    .optional()
    .trim()
    .isLength({ min: 2, max: 50 })
    .withMessage('First name must be between 2 and 50 characters'),
  body('profile.lastName')
    .optional()
    .trim()
    .isLength({ min: 2, max: 50 })
    .withMessage('Last name must be between 2 and 50 characters'),
  body('profile.phone')
    .optional()
    .isMobilePhone('en-GB')
    .withMessage('Please provide a valid UK phone number'),
  body('profile.dateOfBirth')
    .optional()
    .isISO8601()
    .withMessage('Please provide a valid date of birth')
];

// Driver validation rules
export const validateDriverRegistration: ValidationChain[] = [
  body('licenseNumber')
    .trim()
    .isLength({ min: 5, max: 20 })
    .withMessage('License number must be between 5 and 20 characters'),
  body('licenseExpiry')
    .isISO8601()
    .custom((value) => {
      if (new Date(value) <= new Date()) {
        throw new Error('License expiry date must be in the future');
      }
      return true;
    }),
  body('vehicleInfo.make')
    .trim()
    .isLength({ min: 2, max: 50 })
    .withMessage('Vehicle make must be between 2 and 50 characters'),
  body('vehicleInfo.model')
    .trim()
    .isLength({ min: 2, max: 50 })
    .withMessage('Vehicle model must be between 2 and 50 characters'),
  body('vehicleInfo.year')
    .isInt({ min: 2000, max: new Date().getFullYear() + 1 })
    .withMessage('Vehicle year must be between 2000 and current year'),
  body('vehicleInfo.color')
    .trim()
    .isLength({ min: 3, max: 20 })
    .withMessage('Vehicle color must be between 3 and 20 characters'),
  body('vehicleInfo.licensePlate')
    .trim()
    .matches(/^[A-Z]{2}[0-9]{2}\s?[A-Z]{3}$/)
    .withMessage('Please provide a valid UK license plate'),
  body('vehicleInfo.capacity')
    .isInt({ min: 1, max: 8 })
    .withMessage('Vehicle capacity must be between 1 and 8'),
  body('vehicleInfo.type')
    .isIn(Object.values(VehicleType))
    .withMessage('Invalid vehicle type')
];

export const validateDriverUpdate: ValidationChain[] = [
  body('licenseExpiry')
    .optional()
    .isISO8601()
    .custom((value) => {
      if (new Date(value) <= new Date()) {
        throw new Error('License expiry date must be in the future');
      }
      return true;
    }),
  body('vehicleInfo.make')
    .optional()
    .trim()
    .isLength({ min: 2, max: 50 })
    .withMessage('Vehicle make must be between 2 and 50 characters'),
  body('vehicleInfo.model')
    .optional()
    .trim()
    .isLength({ min: 2, max: 50 })
    .withMessage('Vehicle model must be between 2 and 50 characters'),
  body('vehicleInfo.year')
    .optional()
    .isInt({ min: 2000, max: new Date().getFullYear() + 1 })
    .withMessage('Vehicle year must be between 2000 and current year'),
  body('vehicleInfo.color')
    .optional()
    .trim()
    .isLength({ min: 3, max: 20 })
    .withMessage('Vehicle color must be between 3 and 20 characters'),
  body('vehicleInfo.capacity')
    .optional()
    .isInt({ min: 1, max: 8 })
    .withMessage('Vehicle capacity must be between 1 and 8'),
  body('vehicleInfo.type')
    .optional()
    .isIn(Object.values(VehicleType))
    .withMessage('Invalid vehicle type')
];

// Booking validation rules
export const validateBookingCreation: ValidationChain[] = [
  body('pickupLocation.address')
    .trim()
    .isLength({ min: 5, max: 200 })
    .withMessage('Pickup address must be between 5 and 200 characters'),
  body('pickupLocation.coordinates.latitude')
    .isFloat({ min: -90, max: 90 })
    .withMessage('Invalid pickup latitude'),
  body('pickupLocation.coordinates.longitude')
    .isFloat({ min: -180, max: 180 })
    .withMessage('Invalid pickup longitude'),
  body('dropoffLocation.address')
    .trim()
    .isLength({ min: 5, max: 200 })
    .withMessage('Dropoff address must be between 5 and 200 characters'),
  body('dropoffLocation.coordinates.latitude')
    .isFloat({ min: -90, max: 90 })
    .withMessage('Invalid dropoff latitude'),
  body('dropoffLocation.coordinates.longitude')
    .isFloat({ min: -180, max: 180 })
    .withMessage('Invalid dropoff longitude'),
  body('scheduledDateTime')
    .isISO8601()
    .custom((value) => {
      const scheduledDate = new Date(value);
      const now = new Date();
      const minBookingTime = new Date(now.getTime() + 30 * 60 * 1000); // 30 minutes from now
      
      if (scheduledDate <= minBookingTime) {
        throw new Error('Booking must be scheduled at least 30 minutes in advance');
      }
      return true;
    }),
  body('passengers')
    .isInt({ min: 1, max: 8 })
    .withMessage('Number of passengers must be between 1 and 8'),
  body('luggage')
    .optional()
    .isInt({ min: 0, max: 10 })
    .withMessage('Number of luggage items must be between 0 and 10'),
  body('specialRequirements')
    .optional()
    .trim()
    .isLength({ max: 500 })
    .withMessage('Special requirements must not exceed 500 characters'),
  body('estimatedDuration')
    .isInt({ min: 1 })
    .withMessage('Estimated duration must be at least 1 minute'),
  body('estimatedDistance')
    .isFloat({ min: 0.1 })
    .withMessage('Estimated distance must be at least 0.1 km')
];

// Bid validation rules
export const validateBidCreation: ValidationChain[] = [
  body('amount')
    .isFloat({ min: 10 })
    .withMessage('Bid amount must be at least £10'),
  body('message')
    .optional()
    .trim()
    .isLength({ max: 500 })
    .withMessage('Bid message must not exceed 500 characters'),
  body('estimatedArrival')
    .isInt({ min: 5, max: 120 })
    .withMessage('Estimated arrival time must be between 5 and 120 minutes')
];

// Payment validation rules
export const validatePaymentCreation: ValidationChain[] = [
  body('method')
    .isIn(Object.values(PaymentMethod))
    .withMessage('Invalid payment method'),
  body('amount')
    .isFloat({ min: 0.01 })
    .withMessage('Payment amount must be greater than 0')
];

// Location validation rules
export const validateLocationUpdate: ValidationChain[] = [
  body('latitude')
    .isFloat({ min: -90, max: 90 })
    .withMessage('Invalid latitude'),
  body('longitude')
    .isFloat({ min: -180, max: 180 })
    .withMessage('Invalid longitude'),
  body('address')
    .optional()
    .trim()
    .isLength({ max: 200 })
    .withMessage('Address must not exceed 200 characters')
];

// Rating validation rules
export const validateRating: ValidationChain[] = [
  body('rating')
    .isInt({ min: 1, max: 5 })
    .withMessage('Rating must be between 1 and 5'),
  body('comment')
    .optional()
    .trim()
    .isLength({ max: 500 })
    .withMessage('Comment must not exceed 500 characters')
];

// Query parameter validation
export const validatePagination: ValidationChain[] = [
  query('page')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Page must be a positive integer'),
  query('limit')
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage('Limit must be between 1 and 100'),
  query('sort')
    .optional()
    .isString()
    .withMessage('Sort must be a string'),
  query('order')
    .optional()
    .isIn(['asc', 'desc'])
    .withMessage('Order must be either asc or desc')
];

export const validateBookingQuery: ValidationChain[] = [
  ...validatePagination,
  query('status')
    .optional()
    .isIn(Object.values(BookingStatus))
    .withMessage('Invalid booking status'),
  query('startDate')
    .optional()
    .isISO8601()
    .withMessage('Invalid start date format'),
  query('endDate')
    .optional()
    .isISO8601()
    .withMessage('Invalid end date format')
];

// ID parameter validation
export const validateObjectId: ValidationChain[] = [
  param('id')
    .isMongoId()
    .withMessage('Invalid ID format')
];

export const validateBookingId: ValidationChain[] = [
  param('bookingId')
    .isMongoId()
    .withMessage('Invalid booking ID format')
];

export const validateDriverId: ValidationChain[] = [
  param('driverId')
    .isMongoId()
    .withMessage('Invalid driver ID format')
];

export const validateBidId: ValidationChain[] = [
  param('bidId')
    .isMongoId()
    .withMessage('Invalid bid ID format')
];