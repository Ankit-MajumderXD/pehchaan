import { Info, Lock, Mic, ShieldCheck } from "@/components/icons";

// Honest limits of the Live Call Coach, in plain English.
export function CallNotice() {
  return (
    <section aria-labelledby="call-notice-title" className="surface-quiet p-6 sm:p-7">
      <h2 id="call-notice-title" className="flex items-center gap-3 text-[22px] font-semibold">
        <Info size={22} className="text-sage-700" />
        Good to know
      </h2>
      <ul className="mt-4 space-y-4 text-[18px] leading-relaxed text-olive-soft" data-testid="call-notice">
        <li className="flex gap-3">
          <ShieldCheck size={20} className="mt-1 shrink-0 text-sage-700" />
          <span>
            <strong className="font-semibold text-olive">Pehchaan cannot tell if a voice is real or a computer-made copy.</strong>{" "}
            It only looks for the words and tricks scammers use. A familiar voice is not proof.
          </span>
        </li>
        <li className="flex gap-3">
          <Mic size={20} className="mt-1 shrink-0 text-sage-700" />
          <span>
            Pehchaan does not connect to your phone calls. Put the call on speaker so this page can hear it. Listening works
            best in Chrome; if it does not work, try a simulated call or paste a message.
          </span>
        </li>
        <li className="flex gap-3">
          <Lock size={20} className="mt-1 shrink-0 text-sage-700" />
          <span>
            The moving circle only measures how loud the sound is, on this phone. Turning speech into text is done by your
            browser: some browsers, such as Chrome, use their own online service for this. Pehchaan does not record the
            call and does not save or upload the words.
          </span>
        </li>
        <li className="flex gap-3">
          <Lock size={20} className="mt-1 shrink-0 text-sage-700" />
          <span>Pehchaan will never ask for your OTP, PIN or passwords.</span>
        </li>
      </ul>
    </section>
  );
}
