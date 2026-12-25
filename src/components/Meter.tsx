export function Meter({
  label,
  value,
  percent,
  markerPercent,
  detail,
}: {
  label: string;
  value: string;
  percent: number;
  markerPercent?: number;
  detail?: string;
}) {
  const width = Number.isFinite(percent) ? Math.min(100, Math.max(0, percent)) : 0;
  return (
    <div className="meter">
      <div className="meter-top">
        <span>{label}</span>
        <strong className="num">{value}</strong>
      </div>
      <div className="meter-track" role="img" aria-label={`${label}: ${value}${detail ? `. ${detail}` : ""}`}>
        <span className="meter-fill" style={{ width: `${width}%` }} />
        {markerPercent !== undefined && markerPercent > 0 && markerPercent < 100 ? (
          <span className="meter-marker" style={{ left: `${markerPercent}%` }} />
        ) : null}
      </div>
      {detail ? <p className="hint">{detail}</p> : null}
    </div>
  );
}
