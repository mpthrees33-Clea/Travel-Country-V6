"use client";

export function Group({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="mb-5">
      <p className="eyebrow mb-2">{label}</p>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}

export function Chip({
  active,
  onClick,
  children
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`px-4 py-2 text-[12px] uppercase tracking-wider border transition-colors ${
        active
          ? "bg-ink text-bg border-ink"
          : "bg-bg text-ink border-rule hover:border-ink"
      }`}
    >
      {children}
    </button>
  );
}
