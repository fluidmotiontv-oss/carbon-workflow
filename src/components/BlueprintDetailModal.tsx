import { useEffect } from 'react';
import { X, Layers, ListChecks, CheckCircle2 } from 'lucide-react';
import type { SolvedWorkflow } from '../types/workflow';

interface BlueprintDetailModalProps {
  workflow: SolvedWorkflow | null;
  isOpen: boolean;
  onClose: () => void;
  onLoadIntoWorkbench?: (workflow: SolvedWorkflow) => void;
}

export function BlueprintDetailModal({
  workflow,
  isOpen,
  onClose,
  onLoadIntoWorkbench,
}: BlueprintDetailModalProps) {
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !workflow) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm sm:p-6"
    >
      <div
        className="relative flex max-h-[90vh] w-full max-w-4xl flex-col rounded-xl border border-white/[0.12] bg-[#121418] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-start justify-between border-b border-white/[0.08] p-5 sm:p-6">
          <div className="min-w-0 pr-4">
            <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-400">
              <span className="font-medium text-amber-400">{workflow.stack}</span>
              <span aria-hidden="true">·</span>
              <span>{workflow.estimatedTotalTime}</span>
              <span aria-hidden="true">·</span>
              <span className="capitalize">Depth: {workflow.depth}</span>
            </div>
            <h3 id="modal-title" className="mt-2 font-display text-xl font-semibold tracking-tight text-neutral-100 sm:text-2xl">
              {workflow.projectTitle}
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-neutral-300">
              {workflow.summary}
            </p>
            {workflow.tags && workflow.tags.length > 0 && (
              <div className="mt-3 flex flex-wrap items-center gap-1.5">
                {workflow.tags.map((t) => (
                  <span
                    key={t}
                    className="rounded bg-white/[0.06] px-2 py-0.5 font-mono text-[11px] text-amber-300/90"
                  >
                    {t}
                  </span>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close blueprint modal"
            className="rounded-lg border border-white/[0.1] bg-[#0B0C0E] p-2 text-neutral-400 transition-colors hover:text-neutral-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 shrink-0"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Modal Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-8">
          {/* Architecture Diagram / Components Grid */}
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold tracking-wide text-neutral-400 uppercase">
              <Layers className="h-4 w-4 text-amber-400" aria-hidden="true" />
              <span>System Architecture Breakdown</span>
            </div>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {workflow.architecture.map((comp, idx) => (
                <div
                  key={comp.name}
                  className="rounded-lg border border-white/[0.08] bg-[#0B0C0E] p-4"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs text-amber-400 tabular-nums">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <span className="font-mono text-[11px] text-neutral-400">
                      {comp.technology}
                    </span>
                  </div>
                  <h4 className="mt-1.5 text-sm font-medium text-neutral-100">
                    {comp.name}
                  </h4>
                  <p className="mt-1 text-xs leading-relaxed text-neutral-400">
                    {comp.responsibility}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Workflow Steps */}
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold tracking-wide text-neutral-400 uppercase">
              <ListChecks className="h-4 w-4 text-amber-400" aria-hidden="true" />
              <span>Execution Steps ({workflow.steps.length})</span>
            </div>
            <div className="mt-3 space-y-3">
              {workflow.steps.map((step) => (
                <div
                  key={step.stepNumber}
                  className="rounded-lg border border-white/[0.08] bg-[#0B0C0E] p-4"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-medium text-amber-400 tabular-nums">
                      Step {step.stepNumber}
                    </span>
                    <span className="font-mono text-xs text-neutral-400 tabular-nums">
                      {step.estimatedEffort}
                    </span>
                  </div>
                  <h4 className="mt-1 text-sm font-medium text-neutral-100">
                    {step.title}
                  </h4>
                  <p className="mt-1 text-xs text-neutral-300">
                    {step.objective}
                  </p>

                  <div className="mt-3 grid gap-4 border-t border-white/[0.06] pt-3 text-xs sm:grid-cols-3">
                    <div>
                      <span className="font-medium text-neutral-400">Inputs:</span>
                      <ul className="mt-1 space-y-0.5 text-neutral-300">
                        {step.inputs.map((inp) => (
                          <li key={inp}>· {inp}</li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <span className="font-medium text-neutral-400">Outputs:</span>
                      <ul className="mt-1 space-y-0.5 text-neutral-300">
                        {step.outputs.map((out) => (
                          <li key={out}>· {out}</li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <span className="font-medium text-neutral-400">Verification:</span>
                      <p className="mt-1 text-neutral-300 leading-relaxed">
                        {step.verificationCheck}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="flex items-center justify-between border-t border-white/[0.08] bg-[#0B0C0E]/50 px-5 py-4 sm:px-6">
          <div className="text-xs text-neutral-400 tabular-nums">
            <span>{workflow.snippets.length} code modules included</span>
            {workflow.model && (
              <>
                <span aria-hidden="true" className="mx-2">·</span>
                <span>Model: {workflow.model}</span>
              </>
            )}
          </div>

          <div className="flex items-center gap-3">
            {onLoadIntoWorkbench && (
              <button
                type="button"
                onClick={() => {
                  onLoadIntoWorkbench(workflow);
                  onClose();
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-4 py-2 text-xs font-semibold text-[#0B0C0E] transition-colors hover:bg-amber-400 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
              >
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Load in Workbench</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-white/[0.1] px-4 py-2 text-xs font-medium text-neutral-200 transition-colors hover:bg-white/[0.04] hover:text-neutral-100 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
