import "./types/express";
import { Request, Response } from "express";
import app from "./app";
import { initDb } from "./config/initDb";

let databaseReady: Promise<void> | null = null;

function prepareDatabase(): Promise<void> {
  if (!databaseReady) {
    databaseReady = initDb().catch((error) => {
      databaseReady = null;
      throw error;
    });
  }
  return databaseReady;
}

export default async function handler(
  req: Request,
  res: Response
): Promise<void> {
  await prepareDatabase();
  app(req, res);
}
