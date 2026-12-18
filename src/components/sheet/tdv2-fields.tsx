import { FioIcon } from "./fio-icon";
import { TdvSurfaceContext } from "./tdv2-surface-context";
import { useContext, useId, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { MaterialToneContext, useMaterialScope } from "@/lib/use-material-light";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogTrigger,
} from "@/components/ui/dialog";

/** Text belongs to the character surface; blur commits, Escape cancels. */
export function TdvInscription({
  label,
  value,
  onChange,
  disabled = false,
  short = false,
  sign,
}: {
  label: string;
  sign?: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  short?: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const id = useId();
  return (
    <div className="tdv-inscription" data-empty={!value} data-writing={editing || undefined} data-sign={sign || undefined}>
      <label className="tdv-inscription__label" htmlFor={id}>
        {sign && <span className="tdv-official-sign tdv-inscription-sign" style={{maskImage:`url(/icons/fio-mestre/${sign}.svg)`}} aria-hidden="true" />}
        {label}
      </label>
      {disabled ? (
        <strong>{value || "Por definir"}</strong>
      ) : editing ? (
        <Textarea
          id={id}
          autoFocus
          aria-label={label}
          value={draft}
          rows={short ? 1 : 3}
          className="tdv-inline-writing"
          onChange={(event) => setDraft(event.target.value)}
          onBlur={() => {
            if (draft !== value) onChange(draft);
            setEditing(false);
          }}
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              event.preventDefault();
              setDraft(value);
              setEditing(false);
            }
            if ((event.ctrlKey || event.metaKey) && event.key === "Enter")
              event.currentTarget.blur();
          }}
        />
      ) : (
        <button
          id={id}
          type="button"
          aria-label={`Editar ${label}`}
          onClick={() => {
            setDraft(value);
            setEditing(true);
          }}
        >
          <strong>{value || "Por definir"}</strong>
        </button>
      )}
    </div>
  );
}

/** Occasional operations have their own temporary workspace, never a second card. */
export function TdvAction({
  title,
  children,
  disabled = false,
  className = "",
}: {
  title: string;
  children: ReactNode;
  disabled?: boolean;
  className?: string;
}) {
  const folio = useContext(TdvSurfaceContext),
    key = title.toLocaleLowerCase("pt-BR");
  const scope = useMaterialScope();
  const materialPigment = useContext(MaterialToneContext);
  const master = scope?.startsWith("master-");
  const trigger = useRef<HTMLButtonElement>(null);
  const [tone, setTone] = useState("");
  const operation = key.includes("explorar os próximos marcos") || key.includes("comparar com o caderno") ? "projection"
    : key.includes("reforçar reservas") ? "reinforcement"
    : key.includes("correções e permissões") ? "correction"
    : key.includes("reconhecer prática") || key.includes("práticas reconhecidas") ? "practice"
    : key.includes("adaptar à fundação") ? "conversion" : undefined;
  const operationTone: Record<string, string> = {
    projection: "226 191 126", reinforcement: "199 172 120",
    correction: "199 142 132", practice: "166 185 139", conversion: "181 166 206",
  };
  const pigment = (operation && operationTone[operation]) || tone || (master ? materialPigment : "") ||
    ({ pessoa: "153 190 164", constituicao: "208 151 139", expressao: "182 163 209", percurso: "216 188 132" } as Record<string,string>)[folio] || "190 177 141";
  const sign = key.includes("vínculo")
    ? "malha"
    : key.includes("âncora") || key.includes("ancorar") || key.includes("reassentar")
      ? "ancora"
      : key.includes("proteção")
        ? "veu"
        : key.includes("recupera")
          ? "sutura"
          : key.includes("correç") || key.includes("marco")
            ? "dobra"
            : key.includes("express") || key.includes("marca")
              ? "reverbero"
              : "fio";
  return (
    <Dialog onOpenChange={(open) => {
      if (!open || !trigger.current) return;
      const styles = getComputedStyle(trigger.current);
      setTone((styles.getPropertyValue("--record-rgb") || styles.getPropertyValue("--section-rgb") || styles.getPropertyValue("--folio-rgb") || (master ? styles.getPropertyValue("--material-rgb") : "")).trim());
    }}>
      <DialogTrigger asChild>
        <Button ref={trigger} variant="outline" disabled={disabled} className="tdv-context-action">
          {title}
        </Button>
      </DialogTrigger>
      <DialogContent className={`tdv-operation-dialog ${className}`} data-folio={folio} data-operation={operation}
        style={{"--folio-rgb":pigment,"--dialog-ink":pigment,"--material-rgb":pigment} as CSSProperties}>
        <DialogHeader>
          <DialogTitle>
            <span className="tdv-official-sign tdv-operation-sign" style={{maskImage:`url(/icons/fio-mestre/${sign}.svg)`}} aria-hidden="true" />
            {title}
          </DialogTitle>
          <DialogDescription className="sr-only">{title} {master ? "na condução da campanha." : "nesta personagem."}</DialogDescription>
        </DialogHeader>
        <MaterialToneContext.Provider value={pigment}>
          <div className="tdv-operation-body">{children}</div>
        </MaterialToneContext.Provider>
      </DialogContent>
    </Dialog>
  );
}

/** Native radio semantics keep keyboard choice and one selected value. */
export function TdvChoices({
  icons = false,
  label,
  value,
  options,
  onChange,
  disabled = false,
}: {
  label: string;
  value: string;
  options: readonly string[];
  icons?: boolean;
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  const name = useId();
  return (
    <fieldset className="tdv-choices" disabled={disabled}>
      <legend>{label}</legend>
      <div>
        {options.map((option) => (
          <label key={option}>
            <input
              type="radio"
              name={name}
              value={option}
              checked={value === option}
              onChange={() => onChange(option)}
            />
            <span>
              {icons ? <FioIcon name={option} /> : <i aria-hidden="true" />}
              {option}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
export function TdvDisclosure({
  initiallyOpen,
  children,
  className = "",
  open: controlledOpen,
  onOpenChange,
  elementRef,
}: {
  elementRef?: (element: HTMLDetailsElement | null) => void;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  initiallyOpen: boolean;
  children: ReactNode;
  className?: string;
}) {
  const [open, setOpen] = useState(initiallyOpen);
  return (
    <details
      ref={elementRef}
      className={`tdv-disclosure ${className}`}
      open={controlledOpen ?? open}
      onToggle={(e) => {
        setOpen(e.currentTarget.open);
        onOpenChange?.(e.currentTarget.open);
      }}
    >
      {children}
    </details>
  );
}

export function TdvField({
  label,
  value,
  onChange,
  disabled = false,
  short = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  short?: boolean;
}) {
  const id = useId();
  return (
    <div className="tdv-field">
      <label className="tadeon-dossier-label" htmlFor={id}>
        {label}
      </label>
      {short ? (
        <Input
          className="tadeon-dossier-field"
          id={id}
          value={value}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value)}
        />
      ) : (
        <Textarea
          className="tadeon-dossier-field"
          id={id}
          value={value}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value)}
        />
      )}
    </div>
  );
}
export function TdvSelect({
  label,
  value,
  options,
  onChange,
  disabled = false,
  navigation = false,
  compactLabel = false,
}: {
  label: string;
  value: string;
  options: readonly string[];
  onChange: (value: string) => void;
  disabled?: boolean;
  navigation?: boolean;
  compactLabel?: boolean;
}) {
  const id = useId();
  return (
    <div className="tdv-field">
      <label className={compactLabel ? "sr-only" : "tadeon-dossier-label"} htmlFor={id}>
        {label}
      </label>
      <select
        className="tadeon-dossier-field"
        data-view-control={navigation || undefined}
        id={id}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
      >
        {options.map((option) => (
          <option key={option}>{option}</option>
        ))}
      </select>
    </div>
  );
}
export function TdvNumber({
  label,
  value,
  onChange,
  disabled = false,
  min = 0,
  max = 100,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  disabled?: boolean;
  min?: number;
  max?: number;
}) {
  const id = useId();
  return (
    <div className="tdv-field">
      <label className="tadeon-dossier-label" htmlFor={id}>
        {label}
      </label>
      <Input
        className="tadeon-dossier-field"
        id={id}
        type="number"
        min={min}
        max={max}
        value={value}
        disabled={disabled}
        onChange={(e) =>
          onChange(Math.max(min, Math.min(max, Math.round(Number(e.target.value) || 0))))
        }
      />
    </div>
  );
}
export function TdvCheck({
  label,
  value,
  onChange,
  disabled = false,
}: {
  label: string;
  value: boolean;
  onChange: (value: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <label className="tdv-check tadeon-dossier-label">
      <input
        type="checkbox"
        checked={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span>{label}</span>
    </label>
  );
}
