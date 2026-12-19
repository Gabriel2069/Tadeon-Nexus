import { FabricFilaments } from "@/components/fabric-filaments";
import { ArrowDownRight, Check, type LucideIcon } from "lucide-react";

type SummaryItem = {
  label: string;
  value: string | number;
  detail: string;
  icon: LucideIcon;
  tone?: string;
  ratio?: number;
  action?: { name: string; run: () => void; pressed?: boolean };
};

export function UtilitySummary({ items }: { items: SummaryItem[] }) {
  return (
    <div className="tadeon-utility-summary">
      <FabricFilaments className="tadeon-utility-summary__threads" />
      <ul>
        {items.map(({ label, value, detail, action, ratio, tone, icon: Icon }) => {
          const content = (
            <>
              <span className="tadeon-utility-summary__label">
                <Icon aria-hidden />
                {label}
                {action &&
                  (action.pressed ? <Check aria-hidden /> : <ArrowDownRight aria-hidden />)}
              </span>
              <span
                className="tadeon-utility-summary__value"
                data-value-kind={
                  typeof value === "number" || /^[\d.%/]+$/.test(value) ? "number" : "text"
                }
              >
                {value}
              </span>
              <span className="tadeon-utility-summary__detail">{detail}</span>
              {ratio !== undefined && (
                <span className="tadeon-utility-gauge" aria-hidden>
                  <span style={{ width: Math.min(100, Math.max(0, ratio * 100)) + "%" }} />
                </span>
              )}
            </>
          );
          return (
            <li key={label} data-utility-tone={tone}>
              {action ? (
                <button
                  type="button"
                  data-material-surface="metric"
                  aria-label={action.name}
                  aria-description={`${label} · ${value} · ${detail}`}
                  aria-pressed={action.pressed}
                  onClick={action.run}
                  title={action.name}
                >
                  {content}
                </button>
              ) : (
                <div>{content}</div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
