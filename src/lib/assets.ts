// Approved artwork for the home story card and the Family Code emblem.
// Each page still checks the file exists at build time and falls back to its built-in design if it is missing.
// Checked once at build time in server components; never import this from a client component.

import { existsSync } from "node:fs";
import { join } from "node:path";

export const HERO_IMAGE = "/assets/pehchaan-hook.jpeg";
export const FAMILY_IMAGE = "/assets/family-hands.jpeg";

function exists(publicPath: string): boolean {
  try {
    return existsSync(join(process.cwd(), "public", ...publicPath.split("/").filter(Boolean)));
  } catch {
    return false;
  }
}

export function hasHeroImage(): boolean {
  return exists(HERO_IMAGE);
}

export function hasFamilyImage(): boolean {
  return exists(FAMILY_IMAGE);
}
