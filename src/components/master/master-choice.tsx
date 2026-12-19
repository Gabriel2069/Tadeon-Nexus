import { useId } from "react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type Choice = string | number | { value: string | number; label: string; disabled?: boolean };

type ChoiceProps = {
  label: string;
  value: string | number;
  options: readonly Choice[];
  onChange: (value: string) => void;
  disabled?: boolean;
  id?: string;
};

// Prefix the internal value so empty references remain selectable and round-trip as "".
export function MasterChoice({ label, value, options, onChange, disabled, id }: ChoiceProps) {
  const entries: { value: string | number; label: string; disabled?: boolean }[] = options.map(
    (option) => (typeof option === "object" ? option : { value: option, label: String(option) }),
  );
  const selected = entries.find((item) => String(item.value) === String(value));
  return (
    <Select
      value={`item:${value}`}
      onValueChange={(key) => onChange(key.slice(5))}
      disabled={disabled || !entries.length}
    >
      <SelectTrigger id={id} className="tdv-master-choice" aria-label={label}>
        <SelectValue>{selected?.label ?? (value || "Escolher")}</SelectValue>
      </SelectTrigger>
      <SelectContent className="tdv-master-menu">
        {entries.map((item) => (
          <SelectItem
            key={item.value}
            value={`item:${item.value}`}
            disabled={item.disabled}
            textValue={item.label}
          >
            {item.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export function MasterFieldChoice(props: ChoiceProps) {
  const id = useId();
  return (
    <div className="tdv-field">
      <label className="tadeon-dossier-label" htmlFor={id}>
        {props.label}
      </label>
      <MasterChoice {...props} id={id} />
    </div>
  );
}
