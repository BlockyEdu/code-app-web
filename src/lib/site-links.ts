import { navigate } from "./navigate";

export function coursePlatformUrl(): string {
  return import.meta.env.VITE_EDU_APP_URL?.replace(/\/$/, "") || "http://localhost:18082";
}

/** Membership stays on this origin. Programming and education are different subdomains. */
export function openMembership(): void {
  navigate("/membership");
}

export function salesContactUrl(): string {
  return import.meta.env.VITE_SALES_CONTACT_URL?.trim() || "mailto:hello@blockyedu.com";
}
