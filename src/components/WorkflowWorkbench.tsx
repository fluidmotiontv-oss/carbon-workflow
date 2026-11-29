import { useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Code2,
  Copy,
  Download,
  Layers,
  ListChecks,
  Loader2,
  Play,
  RotateCcw,
} from 'lucide-react';
import { PROMPT_STARTERS } from '../data/blueprints';
import type {
  ReasoningDepth,
  RefinedStepResult,
  SolvedWorkflow,
  TargetStack,
} from '../types/workflow';

const STACK_OPTIONS: TargetStack[] = [
  'TypeScript + Express',
  'Next.js App Router',
  'Python FastAPI',
  'Node.js Worker',
];

type OutputTab = 'steps' | 'architecture' | 'snippets';

interface WorkflowWorkbenchProps {
  activeWorkflow: SolvedWorkflow;
  onWorkflowSolved: (workflow: SolvedWorkflow) => void;
}

export function WorkflowWorkbench({
  activeWorkflow,
  onWorkflowSolved,
}: WorkflowWorkbenchProps) {
  const [idea, setIdea] = useState(PROMPT_STARTERS[0].idea);
  const [stack, setStack] = useState<TargetStack>(activeWorkflow.stack);
  const [depth, setDepth] = useState<ReasoningDepth>('deep');
  const [isSolving, setIsSolving] = useState(false);
  const [solveError, setSolveError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<OutputTab>('steps');
  const [selectedSnippetIndex, setSelectedSnippetIndex] = useState(0);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [expandedSteps, setExpandedSteps] = useState<Record<number, boolean>>({ 1: true });

  const [refiningStep, setRefiningStep] = useState<number | null>(null);
  const [refinedByStep, setRefinedByStep] = useState<Record<string, RefinedStepResult>>({});
  const [refineError, setRefineError] = useState<string | null>(null);
  const [exportedBlueprintId, setExportedBlueprintId] = useState<string | null>(null);

  const safeSnippetIndex =
    selectedSnippetIndex < activeWorkflow.snippets.length ? selectedSnippetIndex : 0;
  const activeSnippet = activeWorkflow.snippets[safeSnippetIndex];

  async function handleCopy(text: string, id: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => {
        setCopiedId((current) => (current === id ? null : current));
      }, 1800);
    } catch {
      // Clipboard API unavailable in non-secure context; fallback handled gracefully
    }
  }

  function handleDownloadSnippet(filename: string, code: string) {
    const cleanName = filename.split('/').pop() || 'snippet.ts';
    const blob = new Blob([code], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = cleanName;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);
  }

  function handleDownloadBlueprintJson() {
    const stepPrefix = `${activeWorkflow.id}-`;
    const generatedStepModules = Object.entries(refinedByStep)
      .filter(([key]) => key.startsWith(stepPrefix))
      .map(([key, value]) => ({
        stepNumber: Number(key.slice(stepPrefix.length)),
        ...value,
      }))
      .sort((a, b) => a.stepNumber - b.stepNumber);

    const exportPayload = {
      ...activeWorkflow,
      exportedAt: new Date().toISOString(),
      ...(generatedStepModules.length > 0 ? { generatedStepModules } : {}),
    };

    const slug = activeWorkflow.projectTitle
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
    const filename = `${slug || 'carbon-blueprint'}.json`;

    const blob = new Blob([JSON.stringify(exportPayload, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);

    const exportedId = activeWorkflow.id;
    setExportedBlueprintId(exportedId);
    window.setTimeout(() => {
      setExportedBlueprintId((current) => (current === exportedId ? null : current));
    }, 1800);
  }

  async function handleSolveWorkflow(e: React.FormEvent) {
    e.preventDefault();
    if (idea.trim().length < 10) {
      setSolveError('Describe your workflow or project goal in at least 10 characters.');
      return;
    }

    setIsSolving(true);
    setSolveError(null);
    setRefineError(null);

    try {
      const response = await fetch('/api/workflow/solve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idea, stack, depth }),
      });

      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload.error || `Request failed (${response.status})`);
      }

      onWorkflowSolved(payload as SolvedWorkflow);
      setSelectedSnippetIndex(0);
      setExpandedSteps({ 1: true });
      setActiveTab('steps');
    } catch (err) {
      setSolveError(
        err instanceof Error ? err.message : 'Unable to generate workflow plan.',
      );
    } finally {
      setIsSolving(false);
    }
  }

  async function handleRefineStep(stepNumber: number, title: string, objective: string) {
    const cacheKey = `${activeWorkflow.id}-${stepNumber}`;
    setRefiningStep(stepNumber);
    setRefineError(null);
    setExpandedSteps((prev) => ({ ...prev, [stepNumber]: true }));

    try {
      const response = await fetch('/api/workflow/refine-step', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectTitle: activeWorkflow.projectTitle,
          stack: activeWorkflow.stack,
          stepTitle: title,
          stepObjective: objective,
        }),
      });

      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload.error || `Step expansion failed (${response.status})`);
      }

      setRefinedByStep((prev) => ({
        ...prev,
        [cacheKey]: payload as RefinedStepResult,
      }));
    } catch (err) {
      setRefineError(
        err instanceof Error ? err.message : 'Unable to generate code for this step.',
      );
    } finally {
      setRefiningStep(null);
    }
  }

  function toggleStep(stepNumber: number) {
    setExpandedSteps((prev) => ({
      ...prev,
      [stepNumber]: !prev[stepNumber],
    }));
  }

  return (
    <section id="studio" className="mx-auto max-w-6xl px-6 py-20 border-t border-white/[0.08]">
      <div className="mb-10 flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-xs font-medium tracking-wide text-amber-400">
            Interactive Workbench
          </p>
          <h2 className="mt-2 font-display text-2xl font-semibold tracking-tight text-neutral-100 sm:text-3xl text-balance">
            Decompose an idea into an executable build plan
          </h2>
        </div>
        <p className="max-w-md text-sm leading-relaxed text-neutral-400">
          Specify a system goal, choose your runtime stack, and synthesize ordered steps,
          component boundaries, and copy-ready modules.
        </p>
      </div>

      {/* Input Composer Surface */}
      <form
        onSubmit={handleSolveWorkflow}
        className="rounded-xl border border-white/[0.09] bg-[#121418] p-5 sm:p-6"
      >
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs font-medium text-neutral-400">
            Starter specifications
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            {PROMPT_STARTERS.map((starter) => (
              <button
                key={starter.label}
                type="button"
                onClick={() => {
                  setIdea(starter.idea);
                  setStack(starter.stack);
                  setSolveError(null);
                }}
                className="rounded-md border border-white/[0.08] bg-[#181B20] px-3 py-1.5 text-xs font-medium text-neutral-300 transition-colors hover:border-amber-500/40 hover:text-neutral-100 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
              >
                {starter.label}
              </button>
            ))}
          </div>
        </div>

        <label htmlFor="workflow-idea" className="sr-only">
          Project or workflow specification
        </label>
        <textarea
          id="workflow-idea"
          rows={3}
          value={idea}
          onChange={(e) => setIdea(e.target.value)}
          placeholder="Describe a complex workflow, data pipeline, or backend architecture you want decomposed..."
          className="w-full resize-y rounded-lg border border-white/[0.09] bg-[#0B0C0E] px-4 py-3 text-sm leading-relaxed text-neutral-100 placeholder:text-neutral-500 focus:border-amber-500/60 focus:outline-none focus:ring-1 focus:ring-amber-500/40"
        />

        <div className="mt-4 flex flex-col gap-4 border-t border-white/[0.07] pt-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-4">
            {/* Target Stack Segmented Control */}
            <div className="flex flex-wrap items-center gap-1 rounded-lg border border-white/[0.08] bg-[#0B0C0E] p-1">
              {STACK_OPTIONS.map((option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => setStack(option)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                    stack === option
                      ? 'bg-[#1D2027] text-neutral-100'
                      : 'text-neutral-400 hover:text-neutral-200'
                  }`}
                >
                  {option}
                </button>
              ))}
            </div>

            {/* Reasoning Depth Segmented Control */}
            <div
              className="flex items-center gap-1 rounded-lg border border-white/[0.08] bg-[#0B0C0E] p-1"
              role="group"
              aria-label="Reasoning depth"
            >
              <button
                type="button"
                onClick={() => setDepth('standard')}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                  depth === 'standard'
                    ? 'bg-[#1D2027] text-neutral-100'
                    : 'text-neutral-400 hover:text-neutral-200'
                }`}
              >
                Standard Depth
              </button>
              <button
                type="button"
                onClick={() => setDepth('deep')}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                  depth === 'deep'
                    ? 'bg-[#1D2027] text-amber-300'
                    : 'text-neutral-400 hover:text-neutral-200'
                }`}
              >
                Deep Reasoning
              </button>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                setIdea('');
                setSolveError(null);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.09] px-3.5 py-2 text-xs font-medium text-neutral-300 transition-colors hover:bg-white/[0.04] hover:text-neutral-100 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Clear</span>
            </button>

            <button
              type="submit"
              disabled={isSolving}
              className="inline-flex items-center gap-2 rounded-lg bg-amber-500 px-5 py-2 text-xs font-semibold text-[#0B0C0E] transition-colors hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-60 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
            >
              {isSolving ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  <span>Solving Workflow</span>
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                  <span>Solve Workflow</span>
                </>
              )}
            </button>
          </div>
        </div>

        {solveError && (
          <div
            role="alert"
            className="mt-4 rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-xs text-red-200"
          >
            {solveError}
          </div>
        )}
      </form>

      {/* Output Surface */}
      <div className="mt-6 rounded-xl border border-white/[0.09] bg-[#121418]">
        {/* Project Header & Tab Controls */}
        <div className="flex flex-col gap-5 border-b border-white/[0.08] p-5 sm:p-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-400">
              <span>{activeWorkflow.stack}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{activeWorkflow.steps.length} steps</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{activeWorkflow.snippets.length} snippets</span>
              <span aria-hidden="true">·</span>
              <span>{activeWorkflow.estimatedTotalTime}</span>
              {activeWorkflow.durationMs && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">
                    {(activeWorkflow.durationMs / 1000).toFixed(1)}s
                  </span>
                </>
              )}
            </div>
            <h3 className="mt-2 font-display text-xl font-semibold tracking-tight text-neutral-100">
              {activeWorkflow.projectTitle}
            </h3>
            <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-neutral-400">
              {activeWorkflow.summary}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 self-start shrink-0">
            <button
              type="button"
              onClick={handleDownloadBlueprintJson}
              disabled={isSolving}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.1] bg-[#181B20] px-3.5 py-2 text-xs font-medium text-neutral-200 transition-colors hover:border-amber-500/40 hover:text-neutral-100 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
            >
              {exportedBlueprintId === activeWorkflow.id ? (
                <>
                  <Check className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
                  <span>Exported JSON</span>
                </>
              ) : (
                <>
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Export JSON</span>
                </>
              )}
            </button>

            <div
              role="tablist"
              aria-label="Workflow output views"
              className="flex items-center gap-1 rounded-lg border border-white/[0.08] bg-[#0B0C0E] p-1 shrink-0"
            >
              <button
                role="tab"
                aria-selected={activeTab === 'steps'}
                type="button"
                onClick={() => setActiveTab('steps')}
                className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                  activeTab === 'steps'
                    ? 'bg-[#1D2027] text-neutral-100'
                    : 'text-neutral-400 hover:text-neutral-200'
                }`}
              >
                <ListChecks className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Workflow Plan</span>
              </button>
              <button
                role="tab"
                aria-selected={activeTab === 'architecture'}
                type="button"
                onClick={() => setActiveTab('architecture')}
                className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                  activeTab === 'architecture'
                    ? 'bg-[#1D2027] text-neutral-100'
                    : 'text-neutral-400 hover:text-neutral-200'
                }`}
              >
                <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Architecture</span>
              </button>
              <button
                role="tab"
                aria-selected={activeTab === 'snippets'}
                type="button"
                onClick={() => setActiveTab('snippets')}
                className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                  activeTab === 'snippets'
                    ? 'bg-[#1D2027] text-neutral-100'
                    : 'text-neutral-400 hover:text-neutral-200'
                }`}
              >
                <Code2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Code Snippets</span>
              </button>
            </div>
          </div>
        </div>

        {/* Loading Skeleton State */}
        {isSolving ? (
          <div className="divide-y divide-white/[0.06] p-5 sm:p-6" aria-busy="true">
            {[1, 2, 3].map((row) => (
              <div key={row} className="py-5 first:pt-0 last:pb-0">
                <div className="h-4 w-56 animate-pulse rounded bg-white/[0.08]" />
                <div className="mt-3 h-3 w-full max-w-2xl animate-pulse rounded bg-white/[0.05]" />
                <div className="mt-2 h-3 w-3/4 max-w-xl animate-pulse rounded bg-white/[0.04]" />
              </div>
            ))}
          </div>
        ) : (
          <>
            {/* Tab 1: Multi-Step Workflow Plan */}
            {activeTab === 'steps' && (
              <div className="divide-y divide-white/[0.07]">
                {refineError && (
                  <div
                    role="alert"
                    className="mx-5 mt-5 rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-xs text-red-200 sm:mx-6"
                  >
                    {refineError}
                  </div>
                )}

                {activeWorkflow.steps.map((step) => {
                  const isOpen = Boolean(expandedSteps[step.stepNumber]);
                  const cacheKey = `${activeWorkflow.id}-${step.stepNumber}`;
                  const refined = refinedByStep[cacheKey];
                  const isRefiningThis = refiningStep === step.stepNumber;

                  return (
                    <div key={step.stepNumber} className="p-5 sm:px-6 sm:py-5">
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <button
                          type="button"
                          onClick={() => toggleStep(step.stepNumber)}
                          aria-expanded={isOpen}
                          className="flex flex-1 items-start gap-4 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded-md"
                        >
                          <span className="mt-0.5 font-mono text-xs font-medium text-amber-400 tabular-nums shrink-0">
                            {String(step.stepNumber).padStart(2, '0')}
                          </span>
                          <div className="min-w-0 flex-1">
                            <h4 className="text-base font-medium text-neutral-100">
                              {step.title}
                            </h4>
                            <p className="mt-1 text-sm text-neutral-400">
                              {step.objective}
                            </p>
                          </div>
                          <span className="mt-1 text-neutral-500 shrink-0">
                            {isOpen ? (
                              <ChevronUp className="h-4 w-4" aria-hidden="true" />
                            ) : (
                              <ChevronDown className="h-4 w-4" aria-hidden="true" />
                            )}
                          </span>
                        </button>

                        <div className="flex items-center gap-3 pl-8 sm:pl-0 shrink-0">
                          <span className="font-mono text-xs text-neutral-500 tabular-nums whitespace-nowrap">
                            {step.estimatedEffort}
                          </span>
                          <button
                            type="button"
                            disabled={isRefiningThis}
                            onClick={() =>
                              handleRefineStep(step.stepNumber, step.title, step.objective)
                            }
                            className="inline-flex items-center gap-1.5 rounded-md border border-white/[0.1] bg-[#181B20] px-3 py-1.5 text-xs font-medium text-neutral-200 transition-colors hover:border-amber-500/40 hover:text-amber-300 disabled:opacity-50 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                          >
                            {isRefiningThis ? (
                              <>
                                <Loader2
                                  className="h-3.5 w-3.5 animate-spin"
                                  aria-hidden="true"
                                />
                                <span>Generating</span>
                              </>
                            ) : (
                              <>
                                <Code2 className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>{refined ? 'Regenerate Code' : 'Generate Step Code'}</span>
                              </>
                            )}
                          </button>
                        </div>
                      </div>

                      {isOpen && (
                        <div className="mt-4 pl-8">
                          <div className="grid gap-6 border-t border-white/[0.06] pt-4 md:grid-cols-3">
                            <div>
                              <p className="text-xs font-medium text-neutral-400">Inputs</p>
                              <ul className="mt-2 space-y-1.5 text-xs text-neutral-300">
                                {step.inputs.map((item) => (
                                  <li key={item} className="leading-relaxed">
                                    {item}
                                  </li>
                                ))}
                              </ul>
                            </div>
                            <div>
                              <p className="text-xs font-medium text-neutral-400">Outputs</p>
                              <ul className="mt-2 space-y-1.5 text-xs text-neutral-300">
                                {step.outputs.map((item) => (
                                  <li key={item} className="leading-relaxed">
                                    {item}
                                  </li>
                                ))}
                              </ul>
                            </div>
                            <div>
                              <p className="text-xs font-medium text-neutral-400">
                                Verification Check
                              </p>
                              <p className="mt-2 text-xs leading-relaxed text-neutral-300">
                                {step.verificationCheck}
                              </p>
                            </div>
                          </div>

                          {refined && (
                            <div className="mt-5 rounded-lg border border-white/[0.08] bg-[#0B0C0E] p-4">
                              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.07] pb-3">
                                <div className="flex items-center gap-2 text-xs text-neutral-300">
                                  <span className="font-mono font-medium text-amber-300">
                                    {refined.filename}
                                  </span>
                                  <span aria-hidden="true">·</span>
                                  <span>{refined.language}</span>
                                </div>
                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleCopy(refined.code, `step-${cacheKey}`)
                                    }
                                    className="inline-flex items-center gap-1.5 rounded-md border border-white/[0.09] px-2.5 py-1 text-xs font-medium text-neutral-300 transition-colors hover:text-neutral-100 whitespace-nowrap shrink-0"
                                  >
                                    {copiedId === `step-${cacheKey}` ? (
                                      <>
                                        <Check className="h-3.5 w-3.5 text-amber-400" />
                                        <span>Copied</span>
                                      </>
                                    ) : (
                                      <>
                                        <Copy className="h-3.5 w-3.5" />
                                        <span>Copy</span>
                                      </>
                                    )}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleDownloadSnippet(refined.filename, refined.code)
                                    }
                                    className="inline-flex items-center gap-1.5 rounded-md border border-white/[0.09] px-2.5 py-1 text-xs font-medium text-neutral-300 transition-colors hover:text-neutral-100 whitespace-nowrap shrink-0"
                                  >
                                    <Download className="h-3.5 w-3.5" />
                                    <span>Download</span>
                                  </button>
                                </div>
                              </div>
                              <p className="mt-3 text-xs leading-relaxed text-neutral-400">
                                {refined.explanation}
                              </p>
                              <pre className="mt-3 overflow-x-auto rounded-md bg-[#121418] p-3.5 font-mono text-xs leading-relaxed text-neutral-200">
                                <code>{refined.code}</code>
                              </pre>
                              {refined.edgeCases.length > 0 && (
                                <div className="mt-3 border-t border-white/[0.06] pt-3">
                                  <p className="text-xs font-medium text-neutral-400">
                                    Hardening Edge Cases
                                  </p>
                                  <ul className="mt-1.5 space-y-1 text-xs text-neutral-300">
                                    {refined.edgeCases.map((edge) => (
                                      <li key={edge}>— {edge}</li>
                                    ))}
                                  </ul>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {/* Tab 2: System Architecture Table */}
            {activeTab === 'architecture' && (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-white/[0.08] text-xs font-medium text-neutral-400">
                      <th className="px-6 py-3.5">Index</th>
                      <th className="px-6 py-3.5">Component</th>
                      <th className="px-6 py-3.5">Responsibility</th>
                      <th className="px-6 py-3.5">Runtime Primitive</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.06]">
                    {activeWorkflow.architecture.map((comp, idx) => (
                      <tr key={comp.name} className="hover:bg-white/[0.02] transition-colors">
                        <td className="px-6 py-4 font-mono text-xs text-amber-400 tabular-nums whitespace-nowrap">
                          {String(idx + 1).padStart(2, '0')}
                        </td>
                        <td className="px-6 py-4 font-medium text-neutral-100 whitespace-nowrap">
                          {comp.name}
                        </td>
                        <td className="px-6 py-4 text-neutral-300 leading-relaxed">
                          {comp.responsibility}
                        </td>
                        <td className="px-6 py-4 font-mono text-xs text-neutral-400 whitespace-nowrap">
                          {comp.technology}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* Tab 3: Actionable Code Snippets */}
            {activeTab === 'snippets' && activeSnippet && (
              <div className="grid lg:grid-cols-[260px_1fr]">
                {/* File Selector Rail */}
                <div className="border-b border-white/[0.08] p-3 lg:border-b-0 lg:border-r">
                  <p className="px-3 py-2 text-xs font-medium text-neutral-400">
                    Generated Modules
                  </p>
                  <div className="mt-1 flex flex-col gap-1">
                    {activeWorkflow.snippets.map((snippet, index) => (
                      <button
                        key={snippet.filename}
                        type="button"
                        onClick={() => setSelectedSnippetIndex(index)}
                        className={`flex flex-col items-start rounded-lg px-3 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                          index === safeSnippetIndex
                            ? 'bg-[#1B1E24] text-neutral-100'
                            : 'text-neutral-400 hover:bg-white/[0.03] hover:text-neutral-200'
                        }`}
                      >
                        <span className="w-full truncate font-mono text-xs font-medium">
                          {snippet.filename}
                        </span>
                        <span className="mt-1 text-xs text-neutral-500 line-clamp-1">
                          {snippet.language}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Code Editor Viewport */}
                <div className="min-w-0 p-5 sm:p-6">
                  <div className="flex flex-col gap-4 border-b border-white/[0.07] pb-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <h4 className="font-mono text-sm font-medium text-amber-300 truncate">
                        {activeSnippet.filename}
                      </h4>
                      <p className="mt-1 text-xs text-neutral-400">
                        {activeSnippet.purpose}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          handleCopy(
                            activeSnippet.code,
                            `snippet-${activeWorkflow.id}-${safeSnippetIndex}`,
                          )
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.1] bg-[#181B20] px-3.5 py-2 text-xs font-medium text-neutral-200 transition-colors hover:border-amber-500/40 hover:text-neutral-100 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                      >
                        {copiedId ===
                        `snippet-${activeWorkflow.id}-${safeSnippetIndex}` ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Copy Snippet</span>
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleDownloadSnippet(activeSnippet.filename, activeSnippet.code)
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.1] bg-[#181B20] px-3.5 py-2 text-xs font-medium text-neutral-200 transition-colors hover:border-amber-500/40 hover:text-neutral-100 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                      >
                        <Download className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Download File</span>
                      </button>
                    </div>
                  </div>

                  <pre className="mt-4 max-h-[460px] overflow-auto rounded-lg border border-white/[0.07] bg-[#0B0C0E] p-4 font-mono text-xs leading-relaxed text-neutral-200">
                    <code>{activeSnippet.code}</code>
                  </pre>

                  <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-neutral-400">
                    <span className="font-medium text-neutral-300">Integration note:</span>
                    <span>{activeSnippet.integrationNotes}</span>
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}
