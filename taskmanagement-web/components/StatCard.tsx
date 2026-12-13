type Tone = "neutral" | "pending" | "progress" | "done" | "overdue";

// Full class names are listed here so Tailwind can find them (it can't see names built from pieces).
const toneClasses: Record<Tone, string> = {
  neutral: "border-t-gray-400",
  pending: "border-t-amber-500",
  progress: "border-t-blue-500",
  done: "border-t-green-500",
  overdue: "border-t-red-500",
};

export function StatCard({ label, value, tone }: { label: string; value: number; tone: Tone }) {
  return (
    <div className={`rounded-lg border border-t-4 border-gray-700 p-4 ${toneClasses[tone]}`}>
      <p className="text-sm text-gray-400">{label}</p>
      <p className="mt-1 text-3xl font-bold">{value}</p>
    </div>
  );
}

// A grey, pulsing placeholder shown while the numbers are loading.
export function StatCardSkeleton() {
  return (
    <div className="animate-pulse rounded-lg border border-gray-700 p-4" aria-hidden="true">
      <div className="h-4 w-20 rounded bg-gray-700" />
      <div className="mt-3 h-8 w-12 rounded bg-gray-700" />
    </div>
  );
}