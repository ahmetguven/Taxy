import nodemailer from 'nodemailer';
import { config } from '@/config';

// Create transporter
const transporter = nodemailer.createTransporter({
  host: config.SMTP_HOST,
  port: config.SMTP_PORT,
  secure: false, // true for 465, false for other ports
  auth: {
    user: config.SMTP_USER,
    pass: config.SMTP_PASS
  }
});

export interface EmailOptions {
  to: string;
  subject: string;
  text?: string;
  html?: string;
}

export const sendEmail = async (options: EmailOptions): Promise<void> => {
  const mailOptions = {
    from: `${config.FROM_NAME} <${config.FROM_EMAIL}>`,
    to: options.to,
    subject: options.subject,
    text: options.text,
    html: options.html
  };

  try {
    await transporter.sendMail(mailOptions);
    console.log(`Email sent to ${options.to}`);
  } catch (error) {
    console.error('Email sending failed:', error);
    throw new Error('Email could not be sent');
  }
};

// Email templates
export const emailTemplates = {
  welcome: (name: string) => ({
    subject: 'Welcome to Airport Transfer Service',
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #2563eb;">Welcome to Airport Transfer Service!</h2>
        <p>Dear ${name},</p>
        <p>Thank you for joining our Airport Transfer Service. We're excited to have you on board!</p>
        <p>You can now:</p>
        <ul>
          <li>Book reliable airport transfers</li>
          <li>Connect with verified drivers</li>
          <li>Track your rides in real-time</li>
          <li>Make secure payments</li>
        </ul>
        <p>If you have any questions, feel free to contact our support team.</p>
        <p>Best regards,<br>Airport Transfer Team</p>
      </div>
    `
  }),

  emailVerification: (name: string, verificationUrl: string) => ({
    subject: 'Verify Your Email Address',
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #2563eb;">Verify Your Email Address</h2>
        <p>Dear ${name},</p>
        <p>Please click the button below to verify your email address:</p>
        <div style="text-align: center; margin: 30px 0;">
          <a href="${verificationUrl}" style="background-color: #2563eb; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; display: inline-block;">
            Verify Email
          </a>
        </div>
        <p>If you didn't create an account, you can safely ignore this email.</p>
        <p>Best regards,<br>Airport Transfer Team</p>
      </div>
    `
  }),

  passwordReset: (name: string, resetUrl: string) => ({
    subject: 'Reset Your Password',
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #2563eb;">Reset Your Password</h2>
        <p>Dear ${name},</p>
        <p>You requested to reset your password. Click the button below to set a new password:</p>
        <div style="text-align: center; margin: 30px 0;">
          <a href="${resetUrl}" style="background-color: #dc2626; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; display: inline-block;">
            Reset Password
          </a>
        </div>
        <p>This link will expire in 1 hour. If you didn't request this, please ignore this email.</p>
        <p>Best regards,<br>Airport Transfer Team</p>
      </div>
    `
  }),

  bookingConfirmation: (name: string, bookingNumber: string, pickupLocation: string, dropoffLocation: string, scheduledDateTime: string) => ({
    subject: `Booking Confirmation - ${bookingNumber}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #16a34a;">Booking Confirmed!</h2>
        <p>Dear ${name},</p>
        <p>Your booking has been confirmed. Here are the details:</p>
        <div style="background-color: #f3f4f6; padding: 20px; border-radius: 8px; margin: 20px 0;">
          <p><strong>Booking Number:</strong> ${bookingNumber}</p>
          <p><strong>Pickup:</strong> ${pickupLocation}</p>
          <p><strong>Destination:</strong> ${dropoffLocation}</p>
          <p><strong>Date & Time:</strong> ${scheduledDateTime}</p>
        </div>
        <p>Your driver will contact you shortly before pickup time.</p>
        <p>Best regards,<br>Airport Transfer Team</p>
      </div>
    `
  }),

  driverAssigned: (name: string, bookingNumber: string, driverName: string, vehicleInfo: string, driverPhone: string) => ({
    subject: `Driver Assigned - ${bookingNumber}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #2563eb;">Driver Assigned to Your Booking</h2>
        <p>Dear ${name},</p>
        <p>A driver has been assigned to your booking ${bookingNumber}:</p>
        <div style="background-color: #f3f4f6; padding: 20px; border-radius: 8px; margin: 20px 0;">
          <p><strong>Driver:</strong> ${driverName}</p>
          <p><strong>Vehicle:</strong> ${vehicleInfo}</p>
          <p><strong>Contact:</strong> ${driverPhone}</p>
        </div>
        <p>Your driver will arrive at the scheduled time. You can track their location in the app.</p>
        <p>Best regards,<br>Airport Transfer Team</p>
      </div>
    `
  })
};