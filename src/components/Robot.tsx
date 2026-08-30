type RobotState = "idle" | "thinking" | "listening" | "speaking";

// Signature element: the companion itself. Antenna bulb + eyes carry conversation
// state — cool cyan while it listens to you, warm amber while it speaks.
export function Robot({ state }: { state: RobotState }) {
  return (
    <div className={`robot robot-${state}`} aria-hidden>
      <svg viewBox="0 0 200 220" width="200" height="220" fill="none">
        {/* antenna */}
        <line className="robot-antenna" x1="100" y1="34" x2="100" y2="14" strokeWidth="4" strokeLinecap="round" />
        <circle className="robot-bulb" cx="100" cy="10" r="7" />

        {/* head */}
        <rect className="robot-head" x="34" y="34" width="132" height="120" rx="34" strokeWidth="4" />

        {/* eyes */}
        <rect className="robot-eye robot-eye-l" x="64" y="76" width="22" height="30" rx="9" />
        <rect className="robot-eye robot-eye-r" x="114" y="76" width="22" height="30" rx="9" />

        {/* mouth */}
        <rect className="robot-mouth" x="76" y="122" width="48" height="8" rx="4" />

        {/* body hint */}
        <path className="robot-neck" d="M78 154h44v10a8 8 0 0 1-8 8H86a8 8 0 0 1-8-8z" strokeWidth="4" />
        <rect className="robot-shoulders" x="46" y="184" width="108" height="30" rx="15" strokeWidth="4" />
      </svg>
    </div>
  );
}
