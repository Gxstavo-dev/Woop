import DropdownSelect from "./DropdownSelect";

interface StyledSelectProps {
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
  /** clases del wrapper (ancho/posicion) */
  className?: string;
  ariaLabel?: string;
}

/** Select consistente con desplegable estilizado (ver DropdownSelect). */
export default function StyledSelect({
  value,
  onChange,
  options,
  className = "",
  ariaLabel,
}: StyledSelectProps) {
  return (
    <DropdownSelect
      value={value}
      onChange={onChange}
      options={options}
      className={className}
      ariaLabel={ariaLabel}
    />
  );
}
