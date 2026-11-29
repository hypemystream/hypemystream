export function QlSelect({ value, onChange, options, label: label2, className, align = "left", disabled }) {
  return (
    <select
      className={`qls${className ? ` ${className}` : ""}`}
      data-align={align}
      aria-label={label2}
      value={value}
      disabled={disabled}
      onChange={(e) => onChange(e.currentTarget.value)}
    >
      {options.map((o) => (
        <option key={o.value} value={o.value} disabled={o.disabled} data-count={o.count}>
          {o.label}
        </option>
      ))}
    </select>
  );
}
