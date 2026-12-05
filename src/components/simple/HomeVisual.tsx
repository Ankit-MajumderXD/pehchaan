import Image from "next/image";
import { HERO_IMAGE } from "@/lib/assets";
import { Phone, ShieldCheck } from "@/components/icons";

// The home page's story panel: "a calm shield against a loud call".
// Shows the hero artwork when it is available on this build, otherwise a built-in simulated call card.

function Tagline() {
  return (
    <p className="text-balance font-serif text-[30px] italic leading-[1.1] text-white sm:text-[34px]">
      AI can clone a voice. <span className="text-lime-400">It can&apos;t clone a secret.</span>
    </p>
  );
}

export function HomeVisual({ imageAvailable }: { imageAvailable: boolean }) {
  return imageAvailable ? <ArtworkCard /> : <SimulatedCallCard />;
}

function ArtworkCard() {
  return (
    <figure
      data-testid="home-visual"
      data-variant="artwork"
      className="relative isolate overflow-hidden rounded-[32px] border border-white/10 bg-ink-1 shadow-[0_40px_90px_-40px_rgb(0_0_0/0.9)] lg:rotate-[1.2deg]"
    >
      <div className="relative aspect-[4/3] w-full sm:aspect-[16/10] lg:aspect-[3/4]">
        <Image
          src={HERO_IMAGE}
          alt="Illustration of a woman surrounded by hands pressing red telephones to her ears: the pressure of a scam call."
          fill
          preload
          sizes="(min-width: 1024px) 440px, (min-width: 640px) 600px, 100vw"
          className="object-cover object-[50%_18%]"
        />
        {/* Mobile: a short fade into the caption panel. Desktop: a deep scrim behind the overlaid caption. */}
        <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-ink-1 to-transparent lg:h-full lg:bg-[linear-gradient(to_top,var(--bg-0)_0%,rgb(8_8_8/0.92)_32%,rgb(8_8_8/0.4)_58%,transparent_75%)]" />
      </div>
      <figcaption className="relative px-6 pb-6 pt-2 sm:px-7 lg:absolute lg:inset-x-0 lg:bottom-0 lg:p-7">
        <p className="eyebrow">
          <span className="h-1.5 w-1.5 rounded-full bg-lime-400" />
          The hook
        </p>
        <p className="mt-2 text-lg leading-snug text-neutral-200">A voice you trust. Panic. A demand to pay now.</p>
        <div className="mt-3">
          <Tagline />
        </div>
      </figcaption>
    </figure>
  );
}

/** Built-in fallback: a simulated incoming call, the pressure it applies, and the calm answer. */
function SimulatedCallCard() {
  const pressure = [
    { text: "“Papa, accident ho gaya…”", tone: "border-amber-400/40 bg-amber-400/10 text-amber-100" },
    { text: "“Send money on UPI right now.”", tone: "border-red-400/45 bg-red-500/12 text-red-100" },
    { text: "“Don't tell Mummy.”", tone: "border-red-400/45 bg-red-500/12 text-red-100" },
  ];
  return (
    <figure
      data-testid="home-visual"
      data-variant="simulated"
      className="relative isolate overflow-hidden rounded-[32px] border border-line bg-gradient-to-b from-ink-2 to-ink-1 p-6 shadow-[0_40px_90px_-40px_rgb(0_0_0/0.9)] sm:p-7"
    >
      
      <div className="relative flex items-center justify-between">
        <span className="badge badge-sim">Simulated</span>
        <span className="text-sm font-semibold text-neutral-400">Incoming call</span>
      </div>

      <div className="relative mt-5 flex items-center gap-4">
        <span aria-hidden="true" className="relative grid h-14 w-14 shrink-0 place-items-center rounded-full bg-gradient-to-br from-neutral-600 to-neutral-800 text-xl font-bold text-white">
          R
          <span className="absolute inset-0 rounded-full ring-2 ring-white/40" />
        </span>
        <div>
          <p className="text-[22px] font-bold text-white">“Rohan” (son)</p>
          <p className="flex items-center gap-1.5 text-base text-neutral-400">
            <Phone size={15} /> Unknown number · calling…
          </p>
        </div>
      </div>

      <ul className="relative mt-5 space-y-2" aria-label="What the caller says">
        {pressure.map((p) => (
          <li key={p.text} className={`w-fit max-w-full rounded-2xl rounded-tl-md border px-4 py-2.5 text-[18px] font-semibold ${p.tone}`}>
            {p.text}
          </li>
        ))}
      </ul>

      <div className="relative mt-4 flex items-start gap-3 rounded-2xl border border-lime-400/40 bg-lime-400/[0.06] p-4">
        <ShieldCheck size={24} className="mt-0.5 shrink-0 text-lime-300" />
        <p className="text-[18px] font-semibold leading-snug text-white">
          Pehchaan: Ask for their Pehchaan code before you do anything.
        </p>
      </div>

      <figcaption className="relative mt-6 border-t border-line pt-5">
        <Tagline />
      </figcaption>
    </figure>
  );
}
