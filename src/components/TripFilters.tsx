import { POPULAR_DESTINATIONS } from "@/lib/constants/universities";
import { formatTaka, GROUP_LABELS } from "@/lib/format";
import { Field } from "./ui";

export interface Filters {
  destination: string;
  group: string;
  budget: string;
}

const BUDGETS = [3000, 5000, 8000, 15000];

/** The three trip filters. Pass values and onChange to control them, or neither inside a plain form. */
export default function TripFilters({
  values,
  onChange,
}: {
  values?: Filters;
  onChange?: (name: keyof Filters, value: string) => void;
}) {
  const control = (name: keyof Filters) => ({
    id: `filter-${name}`,
    name,
    className: "field",
    ...(values && onChange
      ? {
          value: values[name],
          onChange: (e: React.ChangeEvent<HTMLSelectElement>) => onChange(name, e.target.value),
        }
      : {}),
  });

  return (
    <>
      <Field id="filter-destination" label="Where to">
        <select {...control("destination")}>
          <option value="">Anywhere</option>
          {POPULAR_DESTINATIONS.map((d) => (
            <option key={d}>{d}</option>
          ))}
        </select>
      </Field>
      <Field id="filter-group" label="Group">
        <select {...control("group")}>
          <option value="">Any group</option>
          {Object.entries(GROUP_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </Field>
      <Field id="filter-budget" label="Cost each">
        <select {...control("budget")}>
          <option value="">Any cost</option>
          {BUDGETS.map((b) => (
            <option key={b} value={b}>
              Up to {formatTaka(b)}
            </option>
          ))}
        </select>
      </Field>
    </>
  );
}
