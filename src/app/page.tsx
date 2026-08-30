import { VoiceCompanion } from "@/components/VoiceCompanion";

export default function Home() {
  return (
    <main className="relative flex min-h-full flex-1 items-center justify-center overflow-hidden bg-[var(--bg)] px-6 text-white">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_42%,var(--bg-glow),transparent_62%)]" />
      <div className="relative z-10">
        <VoiceCompanion />
      </div>
    </main>
  );
}
