// The contact inputs shared by the report form and the edit form on a post.
export default function ContactFields({ values, onChange, restricted }) {
  const set = (key) => (e) => onChange(key, e.target.value);
  return (
    <>
      <label>
        Phone number (optional)
        <input type="tel" value={values.phone} onChange={set('phone')} maxLength={20} placeholder="01XXXXXXXXX" />
      </label>
      <label>
        Facebook or other social link (optional)
        <input value={values.social} onChange={set('social')} maxLength={200} placeholder="facebook.com/your.name" />
      </label>
      <label>
        Where and when to collect (optional)
        <textarea
          value={values.pickup}
          onChange={set('pickup')}
          maxLength={300}
          rows={2}
          placeholder="e.g. Library front desk, Sun-Thu 2-4 pm"
        />
      </label>
      <small className="muted">
        {restricted
          ? 'Only people whose claim you approve can see these.'
          : 'Any signed-in BRACU student who opens your contact can see these.'}
      </small>
    </>
  );
}
