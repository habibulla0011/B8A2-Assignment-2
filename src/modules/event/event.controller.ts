import "../../types/express";
import { NextFunction, Request, Response } from "express";
import { AppError } from "../../utils/AppError";
import { parsePositiveInt } from "../../utils/format";
import * as eventService from "./event.service";

function getEventId(req: Request): number {
  const id = parsePositiveInt(String(req.params.id));
  if (id === null) {
    throw new AppError(400, "Invalid event id");
  }
  return id;
}

export async function createEvent(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError(401, "Authentication token is required");
    }

    const event = await eventService.createEvent(req.body, req.user);
    res.status(201).json({
      success: true,
      message: "Event created successfully",
      data: event,
    });
  } catch (error) {
    next(error);
  }
}

export async function getEvents(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const rawSearch = req.query.search;
    const search =
      typeof rawSearch === "string" && rawSearch.trim() !== ""
        ? rawSearch.trim()
        : undefined;

    const events = await eventService.getEvents(search);
    res.status(200).json({
      success: true,
      message: "Events retrieved successfully",
      data: events,
    });
  } catch (error) {
    next(error);
  }
}

export async function getEventById(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const event = await eventService.getEventById(getEventId(req));
    res.status(200).json({
      success: true,
      message: "Event retrieved successfully",
      data: event,
    });
  } catch (error) {
    next(error);
  }
}

export async function updateEvent(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError(401, "Authentication token is required");
    }

    const event = await eventService.updateEvent(getEventId(req), req.body, req.user);
    res.status(200).json({
      success: true,
      message: "Event updated successfully",
      data: event,
    });
  } catch (error) {
    next(error);
  }
}

export async function deleteEvent(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError(401, "Authentication token is required");
    }

    await eventService.deleteEvent(getEventId(req), req.user);
    res.status(200).json({
      success: true,
      message: "Event deleted successfully",
      data: null,
    });
  } catch (error) {
    next(error);
  }
}
