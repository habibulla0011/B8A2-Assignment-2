import "../../types/express";
import { NextFunction, Request, Response } from "express";
import { AppError } from "../../utils/AppError";
import { parsePositiveInt } from "../../utils/format";
import * as bookingService from "./booking.service";

export async function createBooking(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError(401, "Authentication token is required");
    }

    const booking = await bookingService.createBooking(req.body, req.user);
    res.status(201).json({
      success: true,
      message: "Tickets booked successfully",
      data: booking,
    });
  } catch (error) {
    next(error);
  }
}

export async function getUserBookings(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError(401, "Authentication token is required");
    }

    const bookings = await bookingService.getUserBookings(req.user);
    res.status(200).json({
      success: true,
      message: "Bookings retrieved successfully",
      data: bookings,
    });
  } catch (error) {
    next(error);
  }
}

export async function cancelBooking(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError(401, "Authentication token is required");
    }

    const id = parsePositiveInt(String(req.params.id));
    if (id === null) {
      throw new AppError(400, "Invalid booking id");
    }

    const booking = await bookingService.cancelBooking(id, req.user);
    res.status(200).json({
      success: true,
      message: "Booking cancelled successfully",
      data: booking,
    });
  } catch (error) {
    next(error);
  }
}
