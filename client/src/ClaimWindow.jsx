import { OFFICIAL_DESK, day, dayTime } from './desk.js';

// Tells everyone how long a found item can be claimed, and where it goes after.
export default function ClaimWindow({ item, isOwner, onHandover }) {
  if (item.type !== 'found' || !item.claimBy || item.status !== 'open') return null;
  if (item.handedOverAt) {
    return (
      <p className="notice">
        Handed over on {day(item.handedOverAt)}. Collect it from the {OFFICIAL_DESK}.
      </p>
    );
  }
  if (item.unclaimed) {
    return (
      <div className="notice">
        <p>
          Nobody claimed this in time. It goes to the {OFFICIAL_DESK}.
        </p>
        {isOwner && <button onClick={onHandover}>I handed it to the desk</button>}
      </div>
    );
  }
  return (
    <p className="notice">
      Claim it by <strong>{dayTime(item.claimBy)}</strong>
      {item.claimPlace && (
        <>
          {' '}
          at <strong>{item.claimPlace}</strong>
        </>
      )}
      . If nobody claims it by then, it goes to the {OFFICIAL_DESK}.
    </p>
  );
}
