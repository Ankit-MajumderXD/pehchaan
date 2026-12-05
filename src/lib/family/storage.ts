// The family record kept in this browser's localStorage. Pure functions: no storage access here.

import { isValidSecret, memberIdFor } from "./code.ts";
import { FAMILY_NAME_MAX, MEMBER_NAME_MAX, cleanName } from "./pairing.ts";

export const FAMILY_STORAGE_KEY = "pehchaan.family.v1";
export const MAX_MEMBERS = 20;

export type Member = { id: string; name: string };

export type FamilyData = {
  v: 1;
  familyName: string;
  /** base64url, 32 bytes. Never shown on screen and never sent to a server. */
  secret: string;
  /** This device's person. Their code is the only one this device shows. */
  me: Member;
  /** Other family members this device can check codes for. */
  members: Member[];
};

/** What the screen may show: everything except the secret. */
export type FamilyView = Omit<FamilyData, "secret">;

export type FamilyLoad =
  | { status: "none" }
  | { status: "ok"; data: FamilyData }
  /** Something is stored but it cannot be used. The user is offered a reset. */
  | { status: "damaged" };

export function makeMember(name: string): Member | null {
  const clean = cleanName(name, MEMBER_NAME_MAX);
  return clean ? { id: memberIdFor(clean), name: clean } : null;
}

function parseMember(value: unknown): Member | null {
  if (typeof value !== "object" || value === null) return null;
  const m = makeMember(String((value as Record<string, unknown>).name ?? ""));
  return m;
}

export function parseFamily(raw: string | null): FamilyLoad {
  if (raw === null || raw === "") return { status: "none" };
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return { status: "damaged" };
  }
  if (typeof data !== "object" || data === null || Array.isArray(data)) return { status: "damaged" };
  const d = data as Record<string, unknown>;
  const familyName = cleanName(d.familyName, FAMILY_NAME_MAX);
  const me = parseMember(d.me);
  if (d.v !== 1 || !familyName || !me || !isValidSecret(d.secret)) return { status: "damaged" };

  // A bad member entry is dropped rather than losing the whole family.
  const members: Member[] = [];
  if (Array.isArray(d.members)) {
    for (const item of d.members.slice(0, MAX_MEMBERS)) {
      const m = parseMember(item);
      if (m && m.id !== me.id && !members.some((x) => x.id === m.id)) members.push(m);
    }
  }
  return { status: "ok", data: { v: 1, familyName, secret: d.secret, me, members } };
}

export function serializeFamily(data: FamilyData): string {
  return JSON.stringify(data);
}

export function createFamily(familyName: string, myName: string, secret: string): FamilyData | null {
  const name = cleanName(familyName, FAMILY_NAME_MAX);
  const me = makeMember(myName);
  if (!name || !me || !isValidSecret(secret)) return null;
  return { v: 1, familyName: name, secret, me, members: [] };
}

export type AddMemberResult = { ok: true; data: FamilyData } | { ok: false; error: string };

export function addMember(data: FamilyData, name: string): AddMemberResult {
  const m = makeMember(name);
  if (!m) return { ok: false, error: `Please type a name (up to ${MEMBER_NAME_MAX} letters).` };
  if (m.id === data.me.id) return { ok: false, error: "That is your own name on this phone." };
  if (data.members.some((x) => x.id === m.id)) return { ok: false, error: `${m.name} is already in your list.` };
  if (data.members.length >= MAX_MEMBERS) return { ok: false, error: "Your family list is full." };
  return { ok: true, data: { ...data, members: [...data.members, m] } };
}

export function removeMember(data: FamilyData, id: string): FamilyData {
  return { ...data, members: data.members.filter((m) => m.id !== id) };
}

export function familyView(data: FamilyData): FamilyView {
  return { v: data.v, familyName: data.familyName, me: data.me, members: data.members };
}
