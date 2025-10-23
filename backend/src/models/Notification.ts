import mongoose, { Schema } from 'mongoose';
import { INotification, NotificationType } from '@/types';

const notificationSchema = new Schema<INotification>({
  userId: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  type: {
    type: String,
    enum: Object.values(NotificationType),
    required: true
  },
  title: {
    type: String,
    required: true,
    maxlength: 100
  },
  message: {
    type: String,
    required: true,
    maxlength: 500
  },
  data: {
    type: Schema.Types.Mixed
  },
  read: {
    type: Boolean,
    default: false
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Indexes
notificationSchema.index({ userId: 1 });
notificationSchema.index({ type: 1 });
notificationSchema.index({ read: 1 });
notificationSchema.index({ createdAt: -1 });
notificationSchema.index({ userId: 1, read: 1 });
notificationSchema.index({ userId: 1, createdAt: -1 });

// Virtual for is recent (within last 24 hours)
notificationSchema.virtual('isRecent').get(function() {
  const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
  return this.createdAt > oneDayAgo;
});

// Static method to find notifications by user
notificationSchema.statics.findByUser = function(userId: string, limit: number = 50) {
  return this.find({ userId })
    .sort({ createdAt: -1 })
    .limit(limit);
};

// Static method to find unread notifications by user
notificationSchema.statics.findUnreadByUser = function(userId: string) {
  return this.find({ userId, read: false })
    .sort({ createdAt: -1 });
};

// Static method to count unread notifications
notificationSchema.statics.countUnreadByUser = function(userId: string) {
  return this.countDocuments({ userId, read: false });
};

// Static method to mark all as read for user
notificationSchema.statics.markAllAsReadForUser = function(userId: string) {
  return this.updateMany(
    { userId, read: false },
    { $set: { read: true } }
  );
};

// Static method to create notification
notificationSchema.statics.createNotification = function(
  userId: string,
  type: NotificationType,
  title: string,
  message: string,
  data?: any
) {
  return this.create({
    userId,
    type,
    title,
    message,
    data
  });
};

// Static method to create booking notifications
notificationSchema.statics.createBookingNotification = function(
  userId: string,
  bookingId: string,
  bookingNumber: string,
  type: NotificationType
) {
  const notifications = {
    [NotificationType.BOOKING_CREATED]: {
      title: 'Booking Created',
      message: `Your booking ${bookingNumber} has been created successfully.`
    },
    [NotificationType.BID_RECEIVED]: {
      title: 'New Bid Received',
      message: `You have received a new bid for booking ${bookingNumber}.`
    },
    [NotificationType.BID_ACCEPTED]: {
      title: 'Bid Accepted',
      message: `Your bid for booking ${bookingNumber} has been accepted.`
    },
    [NotificationType.BID_REJECTED]: {
      title: 'Bid Rejected',
      message: `Your bid for booking ${bookingNumber} has been rejected.`
    },
    [NotificationType.DRIVER_ASSIGNED]: {
      title: 'Driver Assigned',
      message: `A driver has been assigned to your booking ${bookingNumber}.`
    }
  };
  
  const notification = notifications[type];
  if (!notification) {
    throw new Error(`Unknown notification type: ${type}`);
  }
  
  return this.create({
    userId,
    type,
    title: notification.title,
    message: notification.message,
    data: { bookingId, bookingNumber }
  });
};

// Static method to create trip notifications
notificationSchema.statics.createTripNotification = function(
  userId: string,
  tripId: string,
  bookingNumber: string,
  type: NotificationType
) {
  const notifications = {
    [NotificationType.TRIP_STARTED]: {
      title: 'Trip Started',
      message: `Your trip for booking ${bookingNumber} has started.`
    },
    [NotificationType.TRIP_COMPLETED]: {
      title: 'Trip Completed',
      message: `Your trip for booking ${bookingNumber} has been completed.`
    },
    [NotificationType.RATING_REQUEST]: {
      title: 'Rate Your Trip',
      message: `Please rate your experience for booking ${bookingNumber}.`
    }
  };
  
  const notification = notifications[type];
  if (!notification) {
    throw new Error(`Unknown notification type: ${type}`);
  }
  
  return this.create({
    userId,
    type,
    title: notification.title,
    message: notification.message,
    data: { tripId, bookingNumber }
  });
};

// Static method to create payment notifications
notificationSchema.statics.createPaymentNotification = function(
  userId: string,
  paymentId: string,
  amount: number,
  bookingNumber: string
) {
  return this.create({
    userId,
    type: NotificationType.PAYMENT_COMPLETED,
    title: 'Payment Completed',
    message: `Payment of £${amount} for booking ${bookingNumber} has been processed successfully.`,
    data: { paymentId, amount, bookingNumber }
  });
};

// Static method to delete old notifications
notificationSchema.statics.deleteOldNotifications = function(daysOld: number = 30) {
  const cutoffDate = new Date(Date.now() - daysOld * 24 * 60 * 60 * 1000);
  return this.deleteMany({ createdAt: { $lt: cutoffDate } });
};

// Instance method to mark as read
notificationSchema.methods.markAsRead = function() {
  this.read = true;
  return this.save();
};

export const Notification = mongoose.model<INotification>('Notification', notificationSchema);