export type UserRole = "attendee" | "organizer";

export interface AuthUser {
  id: number;
  role: UserRole;
}

export interface PublicUser {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  created_at: string;
  updated_at: string;
}
