// A still, soft wash of seafoam, misty blue and champagne behind the page. Purely decorative: no animation, no images,
// hidden from screen readers and pointer events. Motion is kept for the voice orb alone.

export type BackdropVariant = "home" | "call" | "family" | "help";

const WASHES: Record<BackdropVariant, string> = {
  home: "radial-gradient(42rem 30rem at 88% -6%, rgb(216 233 223 / 0.85), transparent 70%), radial-gradient(34rem 26rem at -8% 38%, rgb(242 230 201 / 0.55), transparent 70%), radial-gradient(30rem 24rem at 100% 85%, rgb(168 197 210 / 0.22), transparent 70%)",
  call: "radial-gradient(40rem 32rem at 50% 8%, rgb(216 233 223 / 0.8), transparent 72%), radial-gradient(28rem 22rem at 100% 70%, rgb(168 197 210 / 0.25), transparent 70%), radial-gradient(26rem 20rem at 0% 90%, rgb(242 230 201 / 0.4), transparent 70%)",
  family: "radial-gradient(38rem 28rem at 10% -4%, rgb(216 233 223 / 0.8), transparent 70%), radial-gradient(30rem 24rem at 100% 40%, rgb(213 217 185 / 0.45), transparent 70%)",
  help: "radial-gradient(40rem 26rem at 50% -8%, rgb(242 230 201 / 0.55), transparent 70%)",
};

export function Backdrop({ variant }: { variant: BackdropVariant }) {
  return (
    <div
      aria-hidden="true"
      data-testid="backdrop"
      data-variant={variant}
      className="pointer-events-none fixed inset-0 -z-10"
      style={{ backgroundImage: WASHES[variant] }}
    />
  );
}
