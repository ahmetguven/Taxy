import { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import { User, Driver } from '@/models';
import { generateToken, generateRefreshToken } from '@/utils/jwt';
import { sendEmail, emailTemplates } from '@/utils/email';
import { AuthenticatedRequest, UserRole, UserStatus } from '@/types';
import { config } from '@/config';

// Register user
export const register = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { email, password, role, profile } = req.body;

    // Check if user already exists
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      res.status(400).json({
        success: false,
        error: 'User with this email already exists'
      });
      return;
    }

    // Check if phone number already exists
    const existingPhone = await User.findOne({ 'profile.phone': profile.phone });
    if (existingPhone) {
      res.status(400).json({
        success: false,
        error: 'User with this phone number already exists'
      });
      return;
    }

    // Create user
    const user = await User.create({
      email,
      password,
      role,
      profile,
      status: UserStatus.PENDING_VERIFICATION
    });

    // Generate tokens
    const tokenPayload = {
      id: user._id,
      email: user.email,
      role: user.role
    };

    const token = generateToken(tokenPayload);
    const refreshToken = generateRefreshToken(tokenPayload);

    // Send welcome email
    try {
      const welcomeEmail = emailTemplates.welcome(user.profile.firstName);
      await sendEmail({
        to: user.email,
        ...welcomeEmail
      });
    } catch (emailError) {
      console.error('Welcome email failed:', emailError);
      // Don't fail registration if email fails
    }

    // Remove password from response
    const userResponse = user.toObject();
    delete userResponse.password;

    res.status(201).json({
      success: true,
      message: 'User registered successfully',
      data: {
        user: userResponse,
        token,
        refreshToken
      }
    });
  } catch (error) {
    next(error);
  }
};

// Login user
export const login = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { email, password } = req.body;

    // Check if user exists and get password
    const user = await User.findOne({ email }).select('+password');
    if (!user) {
      res.status(401).json({
        success: false,
        error: 'Invalid credentials'
      });
      return;
    }

    // Check password
    const isPasswordValid = await user.comparePassword(password);
    if (!isPasswordValid) {
      res.status(401).json({
        success: false,
        error: 'Invalid credentials'
      });
      return;
    }

    // Check if user is active
    if (user.status === UserStatus.SUSPENDED) {
      res.status(403).json({
        success: false,
        error: 'Account is suspended. Please contact support.'
      });
      return;
    }

    // Generate tokens
    const tokenPayload = {
      id: user._id,
      email: user.email,
      role: user.role
    };

    const token = generateToken(tokenPayload);
    const refreshToken = generateRefreshToken(tokenPayload);

    // Get driver info if user is a driver
    let driverInfo = null;
    if (user.role === UserRole.DRIVER) {
      driverInfo = await Driver.findOne({ userId: user._id });
    }

    // Remove password from response
    const userResponse = user.toObject();
    delete userResponse.password;

    res.status(200).json({
      success: true,
      message: 'Login successful',
      data: {
        user: userResponse,
        driver: driverInfo,
        token,
        refreshToken
      }
    });
  } catch (error) {
    next(error);
  }
};

// Get current user
export const getMe = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const user = req.user;
    if (!user) {
      res.status(401).json({
        success: false,
        error: 'Not authenticated'
      });
      return;
    }

    // Get driver info if user is a driver
    let driverInfo = null;
    if (user.role === UserRole.DRIVER) {
      driverInfo = await Driver.findOne({ userId: user._id });
    }

    res.status(200).json({
      success: true,
      data: {
        user,
        driver: driverInfo
      }
    });
  } catch (error) {
    next(error);
  }
};

// Update user profile
export const updateProfile = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const user = req.user;
    if (!user) {
      res.status(401).json({
        success: false,
        error: 'Not authenticated'
      });
      return;
    }

    const updates = req.body;

    // Check if phone number is being updated and if it's already taken
    if (updates.profile?.phone && updates.profile.phone !== user.profile.phone) {
      const existingPhone = await User.findOne({ 
        'profile.phone': updates.profile.phone,
        _id: { $ne: user._id }
      });
      
      if (existingPhone) {
        res.status(400).json({
          success: false,
          error: 'Phone number is already in use'
        });
        return;
      }
    }

    // Update user
    const updatedUser = await User.findByIdAndUpdate(
      user._id,
      { $set: updates },
      { new: true, runValidators: true }
    );

    res.status(200).json({
      success: true,
      message: 'Profile updated successfully',
      data: {
        user: updatedUser
      }
    });
  } catch (error) {
    next(error);
  }
};

// Change password
export const changePassword = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const user = req.user;
    if (!user) {
      res.status(401).json({
        success: false,
        error: 'Not authenticated'
      });
      return;
    }

    const { currentPassword, newPassword } = req.body;

    // Get user with password
    const userWithPassword = await User.findById(user._id).select('+password');
    if (!userWithPassword) {
      res.status(404).json({
        success: false,
        error: 'User not found'
      });
      return;
    }

    // Check current password
    const isCurrentPasswordValid = await userWithPassword.comparePassword(currentPassword);
    if (!isCurrentPasswordValid) {
      res.status(400).json({
        success: false,
        error: 'Current password is incorrect'
      });
      return;
    }

    // Update password
    userWithPassword.password = newPassword;
    await userWithPassword.save();

    res.status(200).json({
      success: true,
      message: 'Password changed successfully'
    });
  } catch (error) {
    next(error);
  }
};

// Forgot password
export const forgotPassword = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { email } = req.body;

    const user = await User.findOne({ email });
    if (!user) {
      res.status(404).json({
        success: false,
        error: 'User not found with this email'
      });
      return;
    }

    // Generate reset token
    const resetToken = crypto.randomBytes(32).toString('hex');
    const resetTokenHash = crypto.createHash('sha256').update(resetToken).digest('hex');

    // Save reset token to user (you might want to add these fields to User model)
    // For now, we'll use a simple approach with JWT
    const resetPayload = {
      id: user._id,
      email: user.email,
      role: user.role,
      resetToken: true
    };

    const resetJWT = generateToken(resetPayload);
    const resetUrl = `${config.FRONTEND_URL}/reset-password?token=${resetJWT}`;

    // Send reset email
    const resetEmail = emailTemplates.passwordReset(user.profile.firstName, resetUrl);
    await sendEmail({
      to: user.email,
      ...resetEmail
    });

    res.status(200).json({
      success: true,
      message: 'Password reset email sent'
    });
  } catch (error) {
    next(error);
  }
};

// Reset password
export const resetPassword = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { token, newPassword } = req.body;

    // Verify reset token
    let decoded;
    try {
      decoded = jwt.verify(token, config.JWT_SECRET) as any;
      if (!decoded.resetToken) {
        throw new Error('Invalid reset token');
      }
    } catch (error) {
      res.status(400).json({
        success: false,
        error: 'Invalid or expired reset token'
      });
      return;
    }

    // Find user
    const user = await User.findById(decoded.id);
    if (!user) {
      res.status(404).json({
        success: false,
        error: 'User not found'
      });
      return;
    }

    // Update password
    user.password = newPassword;
    await user.save();

    res.status(200).json({
      success: true,
      message: 'Password reset successfully'
    });
  } catch (error) {
    next(error);
  }
};

// Refresh token
export const refreshToken = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { refreshToken } = req.body;

    if (!refreshToken) {
      res.status(401).json({
        success: false,
        error: 'Refresh token is required'
      });
      return;
    }

    // Verify refresh token
    let decoded;
    try {
      decoded = jwt.verify(refreshToken, config.JWT_SECRET) as any;
    } catch (error) {
      res.status(401).json({
        success: false,
        error: 'Invalid refresh token'
      });
      return;
    }

    // Find user
    const user = await User.findById(decoded.id);
    if (!user) {
      res.status(404).json({
        success: false,
        error: 'User not found'
      });
      return;
    }

    // Generate new tokens
    const tokenPayload = {
      id: user._id,
      email: user.email,
      role: user.role
    };

    const newToken = generateToken(tokenPayload);
    const newRefreshToken = generateRefreshToken(tokenPayload);

    res.status(200).json({
      success: true,
      data: {
        token: newToken,
        refreshToken: newRefreshToken
      }
    });
  } catch (error) {
    next(error);
  }
};

// Logout (client-side token removal)
export const logout = async (req: Request, res: Response): Promise<void> => {
  res.status(200).json({
    success: true,
    message: 'Logged out successfully'
  });
};