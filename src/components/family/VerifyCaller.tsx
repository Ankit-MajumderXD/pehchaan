"use client";

import { useId, useRef, useState, type FormEvent } from "react";
import { CODE_DIGITS, cleanCodeInput, generateCode, generateSecret, verifyCode } from "@/lib/family/code";
import { MEMBER_NAME_MAX } from "@/lib/family/pairing";
import type { Member } from "@/lib/family/storage";
import { codeCheckResult, type CodeCheck } from "@/lib/family/verify";
import { CoachCard } from "@/components/call/CoachCard";
import { card, errorText, input, label, primaryButton, secondaryButton } from "./ui";
import { AlertTriangle, Check, Play, ShieldCheck, Users, X } from "@/components/icons";

type Props = {
  /** null when this phone has no family yet: only the simulated practice is available. */
  secret: string | null;
  members: Member[];
  onAddMember: (name: string) => string | null;
};

type Shown = CodeCheck & { who: string; simulated: boolean };

export function VerifyCaller({ secret, members, onAddMember }: Props) {
  const id = useId();
  const [selected, setSelected] = useState<string | null>(members[0]?.id ?? null);
  const [code, setCode] = useState("");
  const [request, setRequest] = useState("");
  const [newName, setNewName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [addError, setAddError] = useState<string | null>(null);
  const [result, setResult] = useState<Shown | null>(null);
  const [busy, setBusy] = useState(false);
  const resultRef = useRef<HTMLDivElement>(null);

  const member = members.find((m) => m.id === selected) ?? (members.length === 1 ? members[0] : undefined);

  function show(r: Shown) {
    setResult(r);
    requestAnimationFrame(() => resultRef.current?.focus());
  }

  async function check(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!secret) return;
    if (!member) return setError("Choose who they say they are.");
    if (cleanCodeInput(code).length !== CODE_DIGITS) return setError("Type the 6 numbers they read to you.");
    setError(null);
    setBusy(true);
    try {
      const v = await verifyCode(secret, member.id, code);
      show({ ...codeCheckResult(v.ok, request), who: member.name, simulated: false });
    } catch {
      setError("This browser could not check the code. Hang up and call them on the number you saved.");
    } finally {
      setBusy(false);
    }
  }

  function add(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const err = onAddMember(newName);
    if (err) return setAddError(err);
    setAddError(null);
    setNewName("");
  }

  function reset() {
    setResult(null);
    setCode("");
    setRequest("");
    setError(null);
  }

  return (
    <div className="space-y-6">
      {result ? (
        <div ref={resultRef} tabIndex={-1} className="space-y-4 outline-none">
          <ResultBanner result={result} />
          <CoachCard result={result.risk} waiting={false} waitingText="" />
          <button type="button" onClick={reset} data-testid="verify-again" className={secondaryButton}>
            Check another code
          </button>
        </div>
      ) : secret ? (
        <>
          <section aria-labelledby={`${id}-who`} className={card}>
            <h2 id={`${id}-who`} className="flex items-center gap-3 text-2xl font-bold">
              <span className="icon-tile">
                <Users size={22} />
              </span>
              Who do they say they are?
            </h2>
            {members.length > 0 ? (
              <div role="radiogroup" aria-labelledby={`${id}-who`} className="mt-4 grid gap-3 sm:grid-cols-2">
                {members.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    role="radio"
                    aria-checked={member?.id === m.id}
                    data-testid={`member-${m.id}`}
                    onClick={() => setSelected(m.id)}
                    className={`flex min-h-16 items-center justify-center gap-2 rounded-2xl px-5 text-[22px] font-bold transition ${
                      member?.id === m.id
                        ? "bg-gradient-to-b from-blue-500/30 to-indigo-500/20 text-white shadow-[inset_0_0_0_2px_rgb(96_165_250/0.7)]"
                        : "border border-line-strong text-slate-200 hover:border-blue-400/50 hover:bg-white/5"
                    }`}
                  >
                    {member?.id === m.id && <Check size={22} strokeWidth={3} className="text-blue-300" />}
                    {m.name}
                  </button>
                ))}
              </div>
            ) : (
              <p className="mt-2 text-[20px] text-slate-300">Add the family members who may call you.</p>
            )}
            <form onSubmit={add} noValidate className="mt-5" data-testid="add-member-form">
              <label htmlFor={`${id}-add`} className="block text-lg font-semibold text-slate-300">
                Add a family member (use the name they joined with)
              </label>
              <div className="mt-2 flex gap-3">
                <input
                  id={`${id}-add`}
                  data-testid="add-member-name"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  maxLength={MEMBER_NAME_MAX}
                  className={`${input} mt-0 flex-1`}
                  placeholder="For example: Rohan"
                />
                <button type="submit" data-testid="add-member" className="btn btn-outline-blue w-auto px-5 text-[20px]">
                  Add
                </button>
              </div>
              {addError && <p className={errorText}>{addError}</p>}
            </form>
          </section>

          <form onSubmit={check} noValidate className={`${card} space-y-5`} data-testid="verify-form">
            <div>
              <label htmlFor={`${id}-code`} className={label}>
                Ask them: “What is your Pehchaan code?” Type it here
              </label>
              <input
                id={`${id}-code`}
                data-testid="verify-code"
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/[^\d\s-]/g, "").slice(0, 9))}
                inputMode="numeric"
                autoComplete="off"
                className={`${input} min-h-20 text-center font-mono text-[38px] font-bold tracking-[0.3em]`}
                placeholder="000 000"
                aria-describedby={`${id}-clock`}
              />
              <p id={`${id}-clock`} className="mt-2 text-lg text-slate-400">
                Codes change every 30 seconds. If the two phones&apos; clocks are different by more than about half a
                minute, a real code may not match. Then hang up and call them back on the number you saved.
              </p>
            </div>
            <div>
              <label htmlFor={`${id}-req`} className={label}>
                What are they asking for? <span className="font-normal text-slate-400">(optional)</span>
              </label>
              <input
                id={`${id}-req`}
                data-testid="verify-request"
                value={request}
                onChange={(e) => setRequest(e.target.value)}
                maxLength={500}
                className={input}
                placeholder="For example: send money on UPI now"
              />
            </div>
            {error && (
              <p role="alert" className={errorText}>
                {error}
              </p>
            )}
            <button type="submit" disabled={busy} data-testid="verify-submit" className={primaryButton}>
              <ShieldCheck size={26} />
              Check code
            </button>
          </form>
        </>
      ) : (
        <p className={`${card} text-[22px] leading-relaxed text-slate-200`} data-testid="verify-needs-family">
          To check a real caller, first set up your family on the “My family” tab. You can practise below.
        </p>
      )}

      {!result && <Practice onResult={show} />}
    </div>
  );
}

function ResultBanner({ result }: { result: Shown }) {
  return (
    <section
      data-testid="verify-result"
      data-matched={result.matched ? "true" : "false"}
      aria-live="assertive"
      className={`animate-rise relative overflow-hidden rounded-[32px] p-6 sm:p-8 ${
        result.matched
          ? "bg-gradient-to-br from-emerald-300 to-emerald-500 text-slate-950 shadow-[0_30px_70px_-30px_rgb(16_185_129/0.9)]"
          : "bg-gradient-to-br from-red-500 to-red-700 text-white ring-1 ring-red-300/40 shadow-[0_30px_70px_-25px_rgb(239_68_68/0.9)] motion-safe:animate-ring-pulse"
      }`}
    >
      <div aria-hidden="true" className="pointer-events-none absolute -right-16 -top-16 h-52 w-52 rounded-full bg-white/20 blur-3xl" />
      <div className="relative flex items-center gap-3">
        <span aria-hidden="true" className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-black/15 ring-1 ring-white/25">
          {result.matched ? <Check size={30} strokeWidth={3} /> : <X size={30} strokeWidth={3} />}
        </span>
        <div>
          {result.simulated && <p className="mb-1 inline-block rounded-full bg-black/20 px-2.5 py-0.5 text-sm font-extrabold uppercase tracking-wider">Simulated</p>}
          <p className="text-base font-bold uppercase tracking-[0.1em] opacity-85">Caller says they are {result.who}</p>
        </div>
      </div>
      <p className="relative mt-4 text-balance text-[30px] font-extrabold leading-tight tracking-tight sm:text-[36px]">{result.message}</p>
    </section>
  );
}

const PRACTICE_NAME = "Rohan";
const PRACTICE_REQUEST = "Papa, I had an accident. Send money on UPI right now.";

/** A made-up family that exists only in memory, so anyone can see how a check works. */
function Practice({ onResult }: { onResult: (r: Shown) => void }) {
  const secretRef = useRef<string | null>(null);

  async function run(real: boolean) {
    secretRef.current ??= generateSecret();
    const secret = secretRef.current;
    const memberId = PRACTICE_NAME.toLowerCase();
    let spoken: string;
    if (real) {
      spoken = await generateCode(secret, memberId);
    } else {
      // A random guess; in the rare case it is right, guess again so the practice always shows a wrong code.
      const n = new Uint32Array(1);
      do {
        crypto.getRandomValues(n);
        spoken = String(n[0] % 1_000_000).padStart(6, "0");
      } while ((await verifyCode(secret, memberId, spoken)).ok);
    }
    const v = await verifyCode(secret, memberId, spoken);
    onResult({ ...codeCheckResult(v.ok, PRACTICE_REQUEST), who: PRACTICE_NAME, simulated: true });
  }

  return (
    <section aria-labelledby="practice-title" className={card}>
      <h2 id="practice-title" className="flex items-center gap-3 text-2xl font-bold">
        <span className="icon-tile">
          <Play size={20} />
        </span>
        Practise with a simulated call
      </h2>
      <p className="mt-2 text-lg text-slate-300">
        “{PRACTICE_NAME}” calls asking for money. Made-up family, nothing is saved.
      </p>
      <div className="mt-4 space-y-3">
        <button type="button" onClick={() => void run(true)} data-testid="practice-real" className={practiceButton}>
          <Check size={22} strokeWidth={2.6} className="shrink-0 text-emerald-300" />
          <span className="flex-1">
            <Badge />
            <span className="block">The real {PRACTICE_NAME} reads his code</span>
          </span>
        </button>
        <button type="button" onClick={() => void run(false)} data-testid="practice-scammer" className={practiceButton}>
          <AlertTriangle size={22} strokeWidth={2.4} className="shrink-0 text-red-300" />
          <span className="flex-1">
            <Badge />
            <span className="block">A scammer guesses a code</span>
          </span>
        </button>
      </div>
    </section>
  );
}

const practiceButton =
  "flex min-h-16 w-full items-center gap-3 rounded-2xl border border-line-strong bg-white/[0.02] px-4 py-3 text-left text-[19px] font-semibold text-slate-100 transition hover:border-violet-400/60 hover:bg-violet-500/10";

function Badge() {
  return (
    <span className="badge badge-sim mb-1">Simulated</span>
  );
}
