import Image from "next/image";
import { HERO_IMAGE } from "@/lib/assets";
import { Key, Phone, ShieldCheck, Users } from "@/components/icons";

// The home page's story: what the "hook" feels like, and how Pehchaan answers it calmly.
// Uses the approved artwork when it is in this build; otherwise a built-in simulated call.

const ANSWERS = [
  { Icon: ShieldCheck, text: "Notice the pressure: urgency, secrecy, a demand to pay." },
  { Icon: Key, text: "Ask for their Family Code. A cloned voice can't know it." },
  { Icon: Users, text: "Call someone you trust before any money moves." },
];

export function HomeVisual({ imageAvailable }: { imageAvailable: boolean }) {
  return (
    <section aria-labelledby="story-title" className="grid items-center gap-8 rounded-[36px] bg-cream-deep p-6 sm:p-10 lg:grid-cols-2 lg:gap-12">
      {imageAvailable ? <Artwork /> : <SimulatedCall />}
      <div>
        <p className="eyebrow">The hook</p>
        <h2 id="story-title" className="display mt-3 text-balance text-[36px] sm:text-[44px]">
          A voice you trust. Panic. A demand to pay now.
        </h2>
        <p className="mt-4 text-[19px] leading-relaxed text-olive-soft">
          Scammers can copy a loved one&apos;s voice from a short clip. The voice may sound right, but the tricks behind it
          stay the same.
        </p>
        <ul className="mt-6 space-y-3">
          {ANSWERS.map(({ Icon, text }) => (
            <li key={text} className="flex items-start gap-3 text-[19px] leading-snug text-olive">
              <span aria-hidden="true" className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-paper text-sage-700">
                <Icon size={18} />
              </span>
              <span className="pt-1.5">{text}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function Artwork() {
  return (
    <figure data-testid="home-visual" data-variant="artwork" className="relative mx-auto w-full max-w-sm overflow-hidden rounded-[28px] bg-paper">
      <div className="relative aspect-[4/5] w-full">
        <Image
          src={HERO_IMAGE}
          alt="Illustration of a woman surrounded by many hands pressing telephones to her ears: the pressure of a scam call."
          fill
          sizes="(min-width: 1024px) 380px, (min-width: 640px) 380px, 90vw"
          className="object-cover object-[50%_20%] mix-blend-multiply"
        />
      </div>
    </figure>
  );
}

/** Built-in fallback: a simulated incoming call, the pressure it applies, and the calm answer. */
function SimulatedCall() {
  const pressure = ["“Papa, accident ho gaya…”", "“Send money on UPI right now.”", "“Don't tell Mummy.”"];
  return (
    <figure data-testid="home-visual" data-variant="simulated" className="surface mx-auto w-full max-w-sm p-6">
      <div className="flex items-center justify-between">
        <span className="badge badge-sim">Simulated</span>
        <span className="text-[14px] font-medium text-olive-soft">Incoming call</span>
      </div>
      <div className="mt-5 flex items-center gap-4">
        <span aria-hidden="true" className="grid h-14 w-14 place-items-center rounded-full bg-sage-50 text-xl font-semibold text-sage-700">
          R
        </span>
        <div>
          <p className="text-[21px] font-semibold">“Rohan” (son)</p>
          <p className="flex items-center gap-1.5 text-[15px] text-olive-soft">
            <Phone size={14} /> Unknown number
          </p>
        </div>
      </div>
      <ul className="mt-5 space-y-2" aria-label="What the caller says">
        {pressure.map((p) => (
          <li key={p} className="w-fit max-w-full rounded-2xl rounded-tl-md bg-peach-50 px-4 py-2.5 text-[17px] text-olive">
            {p}
          </li>
        ))}
      </ul>
      <figcaption className="mt-4 flex items-start gap-3 rounded-2xl bg-sage-50 p-4 text-[17px] font-medium leading-snug">
        <ShieldCheck size={22} className="mt-0.5 shrink-0 text-sage-700" />
        Pehchaan: Ask for their Family Code before you do anything.
      </figcaption>
    </figure>
  );
}
