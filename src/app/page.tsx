import { VoiceCompanion } from "@/components/VoiceCompanion";

export default function Home() {
  return (
    <main className="relative flex min-h-full flex-1 flex-col items-center justify-center overflow-hidden bg-[#07070b] px-6 text-center text-white">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_40%,rgba(99,102,241,0.18),transparent_60%)]" />

      <div className="relative z-10 flex flex-col items-center gap-10">
        <p className="text-xs font-medium uppercase tracking-[0.3em] text-white/40">
          Voice agent
        </p>

        <VoiceCompanion />
      </div>

      <p className="relative z-10 mt-16 max-w-sm text-xs leading-relaxed text-white/35">
        This conversation is not recorded. Only a text transcript and a few details you
        share are stored. Speak or type — your choice.
      </p>
    </main>
  );
}
