export default function Stars({ value }) {
  return (
    <span className="stars" role="img" aria-label={`${value} out of 5 stars`}>
      {'★'.repeat(Math.round(value))}
      <span className="off">{'★'.repeat(5 - Math.round(value))}</span>
    </span>
  );
}
