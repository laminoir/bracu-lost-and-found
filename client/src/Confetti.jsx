// A short burst of falling paper, drawn with CSS only.
const COLOURS = ['#3f6b57', '#a94f34', '#e0b64f', '#8fb8a0', '#e9a58c'];

export default function Confetti() {
  return (
    <div className="confetti" aria-hidden="true">
      {Array.from({ length: 60 }, (_, i) => (
        <i
          key={i}
          style={{
            left: `${(i * 37) % 100}%`,
            background: COLOURS[i % COLOURS.length],
            animationDelay: `${(i % 12) * 0.08}s`,
          }}
        />
      ))}
    </div>
  );
}
