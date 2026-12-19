// Honours whoever has the most points. A tie is shared by everyone on top.
export default function TopContributor({ leaders }) {
  if (!leaders?.length) return null;
  const top = leaders.filter((l) => l.points === leaders[0].points);
  return (
    <section className="honour">
      <span className="trophy" aria-hidden="true">
        🏆
      </span>
      <div>
        <small>Top contributor · Honesty Award</small>
        <strong>{top.map((l) => (l.isMe ? `${l.name} (you)` : l.name)).join(', ')}</strong>
        <p>
          Thank you for your honesty: {top[0].points} points for returning lost belongings to their owners.
        </p>
      </div>
    </section>
  );
}
