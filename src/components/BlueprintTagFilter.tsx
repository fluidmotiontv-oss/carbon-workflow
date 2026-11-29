import type { SolvedWorkflow } from '../types/workflow';

interface BlueprintTagFilterProps {
  blueprints: SolvedWorkflow[];
  selectedTags: string[];
  onToggleTag: (tag: string) => void;
  onClearTags: () => void;
}

export function BlueprintTagFilter({
  blueprints,
  selectedTags,
  onToggleTag,
  onClearTags,
}: BlueprintTagFilterProps) {
  const allTagsSet = new Set<string>();
  for (const item of blueprints) {
    if (item.stack) {
      allTagsSet.add(item.stack);
    }
    if (item.tags) {
      for (const t of item.tags) {
        allTagsSet.add(t);
      }
    }
  }

  const availableTags = Array.from(allTagsSet).sort();

  if (availableTags.length === 0) return null;

  return (
    <div className="mb-4 rounded-xl border border-white/[0.09] bg-[#121418] p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.07] pb-3">
        <span className="text-xs font-medium text-neutral-300">
          Filter by Tech Stack & Category Tags (Multi-Select)
        </span>
        {selectedTags.length > 0 && (
          <button
            type="button"
            onClick={onClearTags}
            className="text-xs font-medium text-amber-400 hover:text-amber-300 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded px-1"
          >
            Clear filters ({selectedTags.length})
          </button>
        )}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2" role="group" aria-label="Tag filters">
        {availableTags.map((tag) => {
          const isSelected = selectedTags.includes(tag);
          return (
            <button
              key={tag}
              type="button"
              onClick={() => onToggleTag(tag)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                isSelected
                  ? 'bg-amber-500 text-[#0B0C0E] font-semibold'
                  : 'border border-white/[0.09] bg-[#0B0C0E] text-neutral-300 hover:border-amber-500/40 hover:text-neutral-100'
              }`}
            >
              {tag}
            </button>
          );
        })}
      </div>
    </div>
  );
}
