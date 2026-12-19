// Decorations only: falling petals and an original cat mascot.
export default function Anime() {
  return (
    <div aria-hidden="true">
      <div className="petals">
        {Array.from({ length: 14 }, (_, i) => (
          <i
            key={i}
            style={{
              left: `${(i * 7.3 + 3) % 100}%`,
              animationDelay: `${-i * 1.7}s`,
              animationDuration: `${11 + (i % 5) * 2}s`,
            }}
          />
        ))}
      </div>
      <svg className="mascot" viewBox="0 0 120 120">
        <path d="M22 52 18 12l30 20ZM98 52l4-40-30 20Z" fill="#c4a7ff" />
        <path d="M26 40 24 22l14 11ZM94 40l2-18-14 11Z" fill="#ffb3d1" />
        <ellipse cx="60" cy="68" rx="46" ry="42" fill="#fff" stroke="#7b4fd6" strokeWidth="3" />
        <g className="eyes">
          <ellipse cx="42" cy="66" rx="9" ry="12" fill="#3b2463" />
          <ellipse cx="78" cy="66" rx="9" ry="12" fill="#3b2463" />
          <circle cx="45" cy="61" r="4" fill="#fff" />
          <circle cx="81" cy="61" r="4" fill="#fff" />
          <circle cx="39" cy="72" r="2" fill="#8fe3ff" />
          <circle cx="75" cy="72" r="2" fill="#8fe3ff" />
        </g>
        <ellipse cx="28" cy="82" rx="8" ry="5" fill="#ff9ec4" opacity="0.7" />
        <ellipse cx="92" cy="82" rx="8" ry="5" fill="#ff9ec4" opacity="0.7" />
        <path d="M52 84q4 6 8 0 4 6 8 0" fill="none" stroke="#3b2463" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
    </div>
  );
}
