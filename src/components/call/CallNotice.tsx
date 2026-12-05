import { Info, Lock, Mic, ShieldCheck } from "@/components/icons";

// Honest limits of the Live Call Coach, in plain English.
export function CallNotice() {
  return (
    <section aria-labelledby="call-notice-title" className="surface-quiet p-6 sm:p-7">
      <h2 id="call-notice-title" className="flex items-center gap-3 text-2xl font-bold">
        <Info size={24} className="text-lime-300" />
        Good to know
      </h2>
      <ul className="mt-5 space-y-4 text-lg leading-relaxed text-neutral-300" data-testid="call-notice">
        <li className="flex gap-3">
          <ShieldCheck size={22} className="mt-1 shrink-0 text-lime-300" />
          <span>
            <strong className="text-white">Pehchaan cannot tell if a voice is real or a computer-made copy.</strong>{" "}
            It only looks for the words and tricks scammers use. A familiar voice is not proof.
          </span>
        </li>
        <li className="flex gap-3">
          <Mic size={22} className="mt-1 shrink-0 text-lime-300" />
          <span>
            Listening works only in some browsers (it works best in Chrome on Android and on computers). If it does
            not work, try a simulated call or paste a message.
          </span>
        </li>
        <li className="flex gap-3">
          <Lock size={22} className="mt-1 shrink-0 text-lime-300" />
          <span>
            Pehchaan does not record the call and does not save or upload the words. They disappear when you clear or
            close this page. Some browsers, such as Chrome, use their own online service to turn speech into text.
          </span>
        </li>
        <li className="flex gap-3">
          <Lock size={22} className="mt-1 shrink-0 text-lime-300" />
          <span>Pehchaan will never ask for your OTP, PIN or passwords.</span>
        </li>
      </ul>
    </section>
  );
}
