import type { SolvedWorkflow, TargetStack } from '../types/workflow';

const KNOWN_STACKS: TargetStack[] = [
  'TypeScript + Express',
  'Next.js App Router',
  'Python FastAPI',
  'Node.js Worker',
];

interface StackDistributionSummaryProps {
  blueprints: SolvedWorkflow[];
  activeFilter: string;
  onSelectStack: (stack: string) => void;
}

export function StackDistributionSummary({
  blueprints,
  activeFilter,
  onSelectStack,
}: StackDistributionSummaryProps) {
  const counts = new Map<string, number>();
  for (const stack of KNOWN_STACKS) {
    counts.set(stack, 0);
  }
  for (const item of blueprints) {
    counts.set(item.stack, (counts.get(item.stack) ?? 0) + 1);
  }

  const distribution = Array.from(counts.entries())
    .map(([stack, count]) => ({
      stack,
      count,
      percentage: blueprints.length > 0 ? Math.round((count / blueprints.length) * 100) : 0,
    }))
    .sort((a, b) => b.count - a.count || a.stack.localeCompare(b.stack));

  const totalSteps = blueprints.reduce((sum, item) => sum + item.steps.length, 0);
  const totalSnippets = blueprints.reduce((sum, item) => sum + item.snippets.length, 0);
  const normalizedFilter = activeFilter.trim().toLowerCase();

  return (
    <div
      className="mb-6 rounded-xl border border-white/[0.09] bg-[#121418] p-5 sm:p-6"
      aria-label="Technology stack distribution summary"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-white/[0.07] pb-4">
        <div>
          <h3 className="font-display text-sm font-semibold text-neutral-100">
            Stack Distribution
          </h3>
          <p className="mt-1 text-xs text-neutral-400">
            Select a bar to filter the blueprint table below
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-400 tabular-nums">
          <span>
            <strong className="font-mono font-medium text-neutral-200">
              {blueprints.length}
            </strong>{' '}
            {blueprints.length === 1 ? 'workflow' : 'workflows'}
          </span>
          <span aria-hidden="true">·</span>
          <span>
            <strong className="font-mono font-medium text-neutral-200">{totalSteps}</strong>{' '}
            steps
          </span>
          <span aria-hidden="true">·</span>
          <span>
            <strong className="font-mono font-medium text-neutral-200">{totalSnippets}</strong>{' '}
            snippets
          </span>
        </div>
      </div>

      <div className="mt-4 space-y-2.5" role="list" aria-label="Workflow count by technology stack">
        {distribution.map((entry) => {
          const isSelected = normalizedFilter === entry.stack.toLowerCase();
          return (
            <button
              key={entry.stack}
              type="button"
              role="listitem"
              onClick={() => onSelectStack(isSelected ? '' : entry.stack)}
              className={`group flex w-full items-center gap-4 rounded-lg px-2.5 py-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                isSelected ? 'bg-white/[0.05]' : 'hover:bg-white/[0.03]'
              }`}
            >
              <span
                className={`w-40 shrink-0 truncate text-xs font-medium transition-colors ${
                  isSelected
                    ? 'text-amber-300'
                    : entry.count > 0
                      ? 'text-neutral-200'
                      : 'text-neutral-500'
                }`}
              >
                {entry.stack}
              </span>

              <div className="relative h-3 flex-1 overflow-hidden rounded-sm bg-[#0B0C0E]">
                <svg
                  className="h-full w-full"
                  preserveAspectRatio="none"
                  viewBox="0 0 100 12"
                  aria-hidden="true"
                >
                  <rect
                    x="0"
                    y="0"
                    width={entry.percentage}
                    height="12"
                    rx="2"
                    className={
                      isSelected
                        ? 'fill-amber-400'
                        : entry.count > 0
                          ? 'fill-amber-500/85 group-hover:fill-amber-400 transition-colors'
                          : 'fill-transparent'
                    }
                  />
                </svg>
              </div>

              <span className="w-20 shrink-0 text-right font-mono text-xs tabular-nums text-neutral-300">
                {entry.count}{' '}
                <span className="text-neutral-500">({entry.percentage}%)</span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
