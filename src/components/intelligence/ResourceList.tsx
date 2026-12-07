import { LAST_REVIEWED, NOT_CONNECTED, resourcesFor } from "@/lib/india-cyber-safety/knowledge";
import { ExternalLink, Phone } from "@/components/icons";

/** Official Indian reporting resources, each with its source. Link-outs only. */
export function ResourceList({ ids }: { ids: readonly string[] }) {
  const list = resourcesFor(ids);
  if (list.length === 0) return null;
  return (
    <section aria-labelledby="resources-title" className="surface-quiet p-6 sm:p-7">
      <h2 id="resources-title" className="text-[20px] font-semibold">
        Where to get official help
      </h2>
      <ul className="mt-4 space-y-4">
        {list.map((r) => {
          const tel = r.action.href.startsWith("tel:");
          return (
            <li key={r.id}>
              <p className="text-[18px] font-semibold text-olive">{r.title}</p>
              <p className="mt-0.5 text-[16px] leading-relaxed text-olive-soft">{r.use}</p>
              <a
                href={r.action.href}
                {...(tel ? {} : { target: "_blank", rel: "noopener noreferrer" })}
                className={`btn mt-2 min-h-14 text-[18px] ${tel ? "btn-primary" : "btn-secondary"}`}
              >
                {tel ? <Phone size={19} /> : null}
                {r.action.label}
                {!tel && <ExternalLink size={17} />}
              </a>
            </li>
          );
        })}
      </ul>
      <p className="mt-5 text-[14px] leading-relaxed text-olive-soft">
        {NOT_CONNECTED} Links last checked {LAST_REVIEWED}.
      </p>
    </section>
  );
}
