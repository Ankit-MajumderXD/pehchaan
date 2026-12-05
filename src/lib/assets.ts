// Optional artwork that is only present on machines where its licence is being reviewed.
// The folder is git-ignored and Vercel-ignored, so clones and deployments use the built-in fallback design.
// Checked once at build time in server components; never import this from a client component.

import { existsSync } from "node:fs";
import { join } from "node:path";

export const HERO_IMAGE = "/assets/pending-license/pehchaan-hero.jpg";
export const FAMILY_IMAGE = "/assets/pending-license/family-hands.jpg";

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
