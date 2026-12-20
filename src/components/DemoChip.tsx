import { brand } from "@/config/brand";

export function DemoChip() {
  return (
    <span
      data-testid="demo-chip"
      className="rounded-full bg-lime px-3 py-1 text-xs font-bold whitespace-nowrap text-ink"
    >
      {brand.chip}
    </span>
  );
}
