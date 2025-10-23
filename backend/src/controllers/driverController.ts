import { Request, Response, NextFunction } from 'express';
import { Driver, User, Booking, Bid } from '@/models';
import { AuthenticatedRequest, UserRole, VehicleType, DocumentType } from '@/types';

// Register as driver (upgrade existing user account)
export const registerDriver = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const user = req.user;
    if (!user) {
      res.status(401).json({
        success: false,
        error: 'Not authenticated'
      });
      return;
    }

    // Check if user is already a driver
    const existingDriver = await Driver.findOne({ userId: user._id });
    if (existingDriver) {
      res.status(400).json({
        success: false,
        error: 'User is already registered as a driver'
      });
      return;
    }

    const { licenseNumber, licenseExpiry, vehicleInfo, bankDetails } = req.body;

    // Check if license number already exists
    const existingLicense = await Driver.findOne({ licenseNumber });
    if (existingLicense) {
      res.status(400).json({
        success: false,
        error: 'License number is already registered'
      });
      return;
    }

    // Check if license plate already exists
    const existingPlate = await Driver.findOne({ 'vehicleInfo.licensePlate': vehicleInfo.licensePlate });
    if (existingPlate) {
      res.status(400).json({
        success: false,
        error: 'Vehicle license plate is already registered'
      });
      return;
    }

    // Create driver profile
    const driver = await Driver.create({
      userId: user._id,
      licenseNumber,
      licenseExpiry,
      vehicleInfo,
      bankDetails
    });

    // Update user role to driver
    await User.findByIdAndUpdate(user._id, { role: UserRole.DRIVER });

    res.status(201).json({
      success: true,
      message: 'Driver registration successful',
      data: {
        driver
      }
    });
  } catch (error) {
    next(error);
  }
};

// Get driver profile
export const getDriverProfile = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const user = req.user;
    if (!user) {
      res.status(401).json({
        success: false,
        error: 'Not authenticated'
      });
      return;
    }

    const driver = await Driver.findOne({ userId: user._id }).populate('userId', 'profile email');
    if (!driver) {
      res.status(404).json({
        success: false,
        error: 'Driver profile not found'
      });
      return;
    }

    res.status(200).json({
      success: true,
      data: {
        driver
      }
    });
  } catch (error) {
    next(error);
  }
};

// Update driver profile
export const updateDriverProfile = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const user = req.user;
    if (!user) {
      res.status(401).json({
        success: false,
        error: 'Not authenticated'
      });
      return;
    }

    const driver = await Driver.findOne({ userId: user._id });
    if (!driver) {
      res.status(404).json({
        success: false,
        error: 'Driver profile not found'
      });
      return;
    }

    const updates = req.body;

    // Check if license plate is being updated and if it's already taken
    if (updates.vehicleInfo?.licensePlate && updates.vehicleInfo.licensePlate !== driver.vehicleInfo.licensePlate) {
      const existingPlate = await Driver.findOne({ 
        'vehicleInfo.licensePlate': updates.vehicleInfo.licensePlate,
        _id: { $ne: driver._id }
      });
      
      if (existingPlate) {
        res.status(400).json({
          success: false,
          error: 'License plate is already in use'
        });
        return;
      }
    }

    // Update driver
    const updatedDriver = await Driver.findByIdAndUpdate(
      driver._id,
      { $set: updates },
      { new: true, runValidators: true }
    ).populate('userId', 'profile email');

    res.status(200).json({
      success: true,
      message: 'Driver profile updated successfully',
      data: {
        driver: updatedDriver
      }
    });
  } catch (error) {
    next(error);
  }
};

// Upload driver documents
export const uploadDocuments = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const user = req.user;
    if (!user) {
      res.status(401).json({
        success: false,
        error: 'Not authenticated'
      });
      return;
    }

    const driver = await Driver.findOne({ userId: user._id });
    if (!driver) {
      res.status(404).json({
        success: false,
        error: 'Driver profile not found'
      });
      return;
    }

    const files = req.files as { [fieldname: string]: Express.Multer.File[] };
    const documents = [];

    // Process uploaded files
    for (const [fieldname, fileArray] of Object.entries(files)) {
      if (fileArray && fileArray.length > 0) {
        const file = fileArray[0];
        let documentType: DocumentType;

        switch (fieldname) {
          case 'driversLicense':
            documentType = DocumentType.DRIVERS_LICENSE;
            break;
          case 'vehicleRegistration':
            documentType = DocumentType.VEHICLE_REGISTRATION;
            break;
          case 'insurance':
            documentType = DocumentType.INSURANCE;
            break;
          case 'motCertificate':
            documentType = DocumentType.MOT_CERTIFICATE;
            break;
          case 'profilePhoto':
            documentType = DocumentType.PROFILE_PHOTO;
            break;
          default:
            continue;
        }

        documents.push({
          type: documentType,
          url: `/uploads/${file.filename}`,
          verified: false,
          uploadedAt: new Date()
        });
      }
    }

    // Update driver documents
    for (const doc of documents) {
      // Remove existing document of the same type
      driver.documents = driver.documents.filter(d => d.type !== doc.type);
      // Add new document
      driver.documents.push(doc);
    }

    await driver.save();

    res.status(200).json({
      success: true,
      message: 'Documents uploaded successfully',
      data: {
        documents: driver.documents
      }
    });
  } catch (error) {
    next(error);
  }
};

// Update driver location
export const updateLocation = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const user = req.user;
    if (!user) {
      res.status(401).json({
        success: false,
        error: 'Not authenticated'
      });
      return;
    }

    const driver = await Driver.findOne({ userId: user._id });
    if (!driver) {
      res.status(404).json({
        success: false,
        error: 'Driver profile not found'
      });
      return;
    }

    const { latitude, longitude, address } = req.body;

    await driver.updateLocation(latitude, longitude, address);

    res.status(200).json({
      success: true,
      message: 'Location updated successfully',
      data: {
        location: driver.location
      }
    });
  } catch (error) {
    next(error);
  }
};

// Toggle availability
export const toggleAvailability = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const user = req.user;
    if (!user) {
      res.status(401).json({
        success: false,
        error: 'Not authenticated'
      });
      return;
    }

    const driver = await Driver.findOne({ userId: user._id });
    if (!driver) {
      res.status(404).json({
        success: false,
        error: 'Driver profile not found'
      });
      return;
    }

    await driver.toggleAvailability();

    res.status(200).json({
      success: true,
      message: `Driver is now ${driver.isAvailable ? 'available' : 'unavailable'}`,
      data: {
        isAvailable: driver.isAvailable
      }
    });
  } catch (error) {
    next(error);
  }
};

// Get nearby bookings for bidding
export const getNearbyBookings = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const user = req.user;
    if (!user) {
      res.status(401).json({
        success: false,
        error: 'Not authenticated'
      });
      return;
    }

    const driver = await Driver.findOne({ userId: user._id });
    if (!driver) {
      res.status(404).json({
        success: false,
        error: 'Driver profile not found'
      });
      return;
    }

    if (!driver.location) {
      res.status(400).json({
        success: false,
        error: 'Driver location not set'
      });
      return;
    }

    const { radius = 10000 } = req.query; // 10km default

    const bookings = await Booking.findOpenForBidding(
      driver.location.coordinates,
      Number(radius)
    );

    // Filter out bookings where driver has already bid
    const bookingsWithBidStatus = await Promise.all(
      bookings.map(async (booking) => {
        const existingBid = await Bid.findOne({
          bookingId: booking._id,
          driverId: driver._id
        });

        return {
          ...booking.toObject(),
          hasDriverBid: !!existingBid,
          driverBid: existingBid
        };
      })
    );

    res.status(200).json({
      success: true,
      data: {
        bookings: bookingsWithBidStatus
      }
    });
  } catch (error) {
    next(error);
  }
};

// Get driver's bids
export const getMyBids = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const user = req.user;
    if (!user) {
      res.status(401).json({
        success: false,
        error: 'Not authenticated'
      });
      return;
    }

    const driver = await Driver.findOne({ userId: user._id });
    if (!driver) {
      res.status(404).json({
        success: false,
        error: 'Driver profile not found'
      });
      return;
    }

    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 10;
    const skip = (page - 1) * limit;

    const bids = await Bid.findByDriver(driver._id)
      .skip(skip)
      .limit(limit);

    const total = await Bid.countDocuments({ driverId: driver._id });

    res.status(200).json({
      success: true,
      data: {
        bids,
        pagination: {
          page,
          limit,
          total,
          pages: Math.ceil(total / limit)
        }
      }
    });
  } catch (error) {
    next(error);
  }
};

// Get driver's bookings
export const getMyBookings = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const user = req.user;
    if (!user) {
      res.status(401).json({
        success: false,
        error: 'Not authenticated'
      });
      return;
    }

    const driver = await Driver.findOne({ userId: user._id });
    if (!driver) {
      res.status(404).json({
        success: false,
        error: 'Driver profile not found'
      });
      return;
    }

    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 10;
    const skip = (page - 1) * limit;

    const bookings = await Booking.findByDriver(driver._id)
      .skip(skip)
      .limit(limit);

    const total = await Booking.countDocuments({ driverId: driver._id });

    res.status(200).json({
      success: true,
      data: {
        bookings,
        pagination: {
          page,
          limit,
          total,
          pages: Math.ceil(total / limit)
        }
      }
    });
  } catch (error) {
    next(error);
  }
};

// Get driver statistics
export const getDriverStats = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const user = req.user;
    if (!user) {
      res.status(401).json({
        success: false,
        error: 'Not authenticated'
      });
      return;
    }

    const driver = await Driver.findOne({ userId: user._id });
    if (!driver) {
      res.status(404).json({
        success: false,
        error: 'Driver profile not found'
      });
      return;
    }

    // Get various statistics
    const totalBookings = await Booking.countDocuments({ driverId: driver._id });
    const completedBookings = await Booking.countDocuments({ 
      driverId: driver._id, 
      status: 'completed' 
    });
    const activeBids = await Bid.countDocuments({ 
      driverId: driver._id, 
      status: 'pending' 
    });
    const acceptedBids = await Bid.countDocuments({ 
      driverId: driver._id, 
      status: 'accepted' 
    });

    // Calculate earnings (you might want to get this from Payment model)
    const earnings = {
      total: 0, // Calculate from payments
      thisMonth: 0,
      thisWeek: 0
    };

    res.status(200).json({
      success: true,
      data: {
        stats: {
          totalBookings,
          completedBookings,
          activeBids,
          acceptedBids,
          rating: driver.rating,
          totalTrips: driver.totalTrips,
          isVerified: driver.isVerified,
          earnings
        }
      }
    });
  } catch (error) {
    next(error);
  }
};