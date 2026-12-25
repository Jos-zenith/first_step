type TextFieldProps = {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  hint?: string;
  error?: string;
  prefix?: string;
  suffix?: string;
  inputMode?: "numeric" | "decimal" | "text";
};

export function TextField({
  id,
  label,
  value,
  onChange,
  hint,
  error,
  prefix,
  suffix,
  inputMode = "numeric",
}: TextFieldProps) {
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy = [hint ? hintId : null, error ? errorId : null].filter(Boolean).join(" ");

  const input = (
    <input
      id={id}
      name={id}
      type="text"
      inputMode={inputMode}
      autoComplete="off"
      enterKeyHint="next"
      value={value}
      aria-invalid={error ? true : undefined}
      aria-describedby={describedBy || undefined}
      onChange={(event) => onChange(event.target.value)}
    />
  );

  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {hint ? (
        <p className="hint" id={hintId}>
          {hint}
        </p>
      ) : null}
      {prefix || suffix ? (
        <div className="money-input">
          {prefix ? (
            <span className="affix" aria-hidden="true">
              {prefix}
            </span>
          ) : null}
          {input}
          {suffix ? <span className="affix">{suffix}</span> : null}
        </div>
      ) : (
        input
      )}
      {error ? (
        <p className="field-error" id={errorId} role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
