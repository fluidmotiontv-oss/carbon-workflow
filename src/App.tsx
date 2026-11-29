import { useState } from 'react';
import { ArrowRight, ArrowUpDown, Check, Copy, Download, Layers, Search, X } from 'lucide-react';
import { BlueprintTagFilter } from './components/BlueprintTagFilter';
import { BlueprintDetailModal } from './components/BlueprintDetailModal';
import { StackDistributionSummary } from './components/StackDistributionSummary';
import { WorkflowWorkbench } from './components/WorkflowWorkbench';
import { INITIAL_BLUEPRINTS } from './data/blueprints';
import type { SolvedWorkflow } from './types/workflow';

const INTEGRATION_SNIPPET = `import { GoogleGenAI, ThinkingLevel, Type } from "@google/genai";

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { "User-Agent": "aistudio-build" } },
});

const result = await ai.models.generateContent({
  model: "gemini-4-hydrogen",
  contents: "Decompose webhook retry queue into verified build steps.",
  config: {
    thinkingConfig: { thinkingLevel: ThinkingLevel.XHIGH },
    responseMimeType: "application/json",
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        projectTitle: { type: Type.STRING },
        steps: { type: Type.ARRAY, items: { type: Type.STRING } },
      },
      required: ["projectTitle", "steps"],
    },
  },
});`;

export function App() {
  const [blueprints, setBlueprints] = useState<SolvedWorkflow[]>(INITIAL_BLUEPRINTS);
  const [activeWorkflowId, setActiveWorkflowId] = useState<string>(INITIAL_BLUEPRINTS[0].id);
  const [imageFailed, setImageFailed] = useState(false);
  const [copiedSdk, setCopiedSdk] = useState(false);
  const [blueprintQuery, setBlueprintQuery] = useState('');
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [sortColumn, setSortColumn] = useState<'projectTitle' | 'stack' | 'steps' | null>(null);
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');
  const [exportedCsv, setExportedCsv] = useState(false);
  const [modalWorkflow, setModalWorkflow] = useState<SolvedWorkflow | null>(null);

  const activeWorkflow =
    blueprints.find((item) => item.id === activeWorkflowId) ?? blueprints[0];

  function handleToggleTag(tag: string) {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag],
    );
  }

  const normalizedQuery = blueprintQuery.trim().toLowerCase();
  const searchedBlueprints = blueprints.filter((item) => {
    const matchesQuery =
      !normalizedQuery ||
      item.projectTitle.toLowerCase().includes(normalizedQuery) ||
      item.stack.toLowerCase().includes(normalizedQuery) ||
      (item.tags && item.tags.some((t) => t.toLowerCase().includes(normalizedQuery)));

    const matchesTags =
      selectedTags.length === 0 ||
      selectedTags.includes(item.stack) ||
      (item.tags && item.tags.some((t) => selectedTags.includes(t)));

    return matchesQuery && matchesTags;
  });

  const filteredBlueprints = [...searchedBlueprints].sort((a, b) => {
    if (!sortColumn) return 0;
    let comparison = 0;
    if (sortColumn === 'projectTitle') {
      comparison = a.projectTitle.localeCompare(b.projectTitle);
    } else if (sortColumn === 'stack') {
      comparison = a.stack.localeCompare(b.stack);
    } else if (sortColumn === 'steps') {
      comparison = a.steps.length - b.steps.length;
    }
    return sortDirection === 'asc' ? comparison : -comparison;
  });

  function handleSort(column: 'projectTitle' | 'stack' | 'steps') {
    if (sortColumn === column) {
      if (sortDirection === 'asc') {
        setSortDirection('desc');
      } else {
        setSortColumn(null);
        setSortDirection('asc');
      }
    } else {
      setSortColumn(column);
      setSortDirection('asc');
    }
  }

  function handleWorkflowSolved(solved: SolvedWorkflow) {
    setBlueprints((prev) => [solved, ...prev]);
    setActiveWorkflowId(solved.id);
  }

  function handleSelectBlueprint(id: string) {
    setActiveWorkflowId(id);
    const studioEl = document.getElementById('studio');
    if (studioEl) {
      studioEl.scrollIntoView({ behavior: 'smooth' });
    }
  }

  function handleExportCsv() {
    const headers = ['Project Title', 'Summary', 'Target Stack', 'Steps Count', 'Snippets Count', 'Tags'];
    const rows = filteredBlueprints.map((item) => [
      `"${item.projectTitle.replace(/"/g, '""')}"`,
      `"${item.summary.replace(/"/g, '""')}"`,
      `"${item.stack.replace(/"/g, '""')}"`,
      item.steps.length,
      item.snippets.length,
      `"${(item.tags || []).join(', ').replace(/"/g, '""')}"`,
    ]);

    const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `blueprints-export-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);

    setExportedCsv(true);
    window.setTimeout(() => setExportedCsv(false), 1800);
  }

  function handleDownloadRowJson(workflow: SolvedWorkflow) {
    const slug = workflow.projectTitle
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
    const filename = `${slug || 'blueprint'}.json`;

    const blob = new Blob([JSON.stringify(workflow, null, 2)], {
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
  }

  async function handleCopySdk() {
    try {
      await navigator.clipboard.writeText(INTEGRATION_SNIPPET);
      setCopiedSdk(true);
      window.setTimeout(() => setCopiedSdk(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  }

  return (
    <div className="min-h-screen bg-[#0B0C0E] text-[#F1F3F5]">
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-30 border-b border-white/[0.08] bg-[#0B0C0E]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-6 py-4">
          {/* Zone 1: Single-line Wordmark */}
          <a
            href="#overview"
            className="font-display text-lg font-bold tracking-tight text-neutral-100 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded-sm"
          >
            Carbon Studio
          </a>

          {/* Zone 2: 4 single-line nav links */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-neutral-400"
          >
            <a
              href="#overview"
              className="transition-colors hover:text-neutral-100 hover:underline underline-offset-4 whitespace-nowrap shrink-0"
            >
              Overview
            </a>
            <a
              href="#studio"
              className="transition-colors hover:text-neutral-100 hover:underline underline-offset-4 whitespace-nowrap shrink-0"
            >
              Workbench
            </a>
            <a
              href="#blueprints"
              className="transition-colors hover:text-neutral-100 hover:underline underline-offset-4 whitespace-nowrap shrink-0"
            >
              Blueprints
            </a>
            <a
              href="#integration"
              className="transition-colors hover:text-neutral-100 hover:underline underline-offset-4 whitespace-nowrap shrink-0"
            >
              Integration
            </a>
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="shrink-0">
            <a
              href="#studio"
              className="inline-flex items-center rounded-lg bg-amber-500 px-4 py-2 text-xs font-semibold text-[#0B0C0E] transition-colors hover:bg-amber-400 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
            >
              Open Workbench
            </a>
          </div>
        </div>
      </header>

      <main>
        {/* Hero Split */}
        <section id="overview" className="mx-auto max-w-6xl px-6 pt-16 pb-16 lg:pt-20 lg:pb-20">
          <div className="grid items-stretch gap-10 lg:grid-cols-[1.15fr_0.85fr] lg:gap-12">
            <div className="flex flex-col justify-center">
              <p className="text-xs font-medium tracking-wide text-amber-400">
                Multi-Step Engineering Workbench
              </p>
              <h1 className="mt-4 font-display text-[clamp(2.25rem,4vw,3.5rem)] font-bold leading-[1.08] tracking-tight text-neutral-100 text-balance">
                Frontier execution for complex workflows
              </h1>
              <p className="mt-5 max-w-xl text-base leading-relaxed text-neutral-400">
                Turn ambitious system ideas into ordered execution steps, clear architectural
                boundaries, and integration-ready code snippets you can inspect and ship.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-4">
                <a
                  href="#studio"
                  className="inline-flex items-center gap-2 rounded-lg bg-amber-500 px-5 py-3 text-sm font-semibold text-[#0B0C0E] transition-colors hover:bg-amber-400 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
                >
                  <span>Start a Workflow</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </a>
                <a
                  href="#blueprints"
                  className="inline-flex items-center rounded-lg border border-white/[0.12] px-5 py-3 text-sm font-medium text-neutral-200 transition-colors hover:bg-white/[0.04] hover:text-neutral-100 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                >
                  Browse Blueprints
                </a>
              </div>
            </div>

            <div className="relative overflow-hidden rounded-xl border border-white/[0.09] bg-[#121418] aspect-[4/3] lg:aspect-auto">
              {!imageFailed ? (
                <img
                  src="/src/assets/images/carbon_monolith_hero_1795884934708.jpg"
                  alt="Precision-machined matte black carbon fiber and anodized aluminum stepped monolith"
                  referrerPolicy="no-referrer"
                  onError={() => setImageFailed(true)}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full min-h-[280px] flex-col items-center justify-center bg-[#121418] p-8 text-center">
                  <Layers className="h-10 w-10 text-amber-400" aria-hidden="true" />
                  <p className="mt-3 font-display text-base font-medium text-neutral-200">
                    Structured Carbon Architecture
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* 3-Column Capability Strip below hero split */}
          <div className="mt-14 grid gap-8 border-t border-white/[0.08] pt-10 md:grid-cols-3">
            <div>
              <h2 className="font-display text-base font-semibold text-neutral-100">
                01. End-to-End Decomposition
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-neutral-400">
                Breaks multi-stage tasks into sequenced steps with explicit inputs, outputs,
                and runnable verification checks.
              </p>
            </div>
            <div>
              <h2 className="font-display text-base font-semibold text-neutral-100">
                02. Real Project Structure
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-neutral-400">
                Maps every capability to concrete runtime modules and clean service boundaries
                without boilerplate filler.
              </p>
            </div>
            <div>
              <h2 className="font-display text-base font-semibold text-neutral-100">
                03. Actionable Code Snippets
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-neutral-400">
                Produces typed, self-contained modules ready to copy into your repository or
                download directly as files.
              </p>
            </div>
          </div>
        </section>

        {/* Interactive Multi-Step Workbench */}
        <WorkflowWorkbench
          activeWorkflow={activeWorkflow}
          onWorkflowSolved={handleWorkflowSolved}
        />

        {/* Reference & Saved Blueprints */}
        <section id="blueprints" className="mx-auto max-w-6xl px-6 py-20 border-t border-white/[0.08]">
          <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-medium tracking-wide text-amber-400">
                Saved & Reference Blueprints
              </p>
              <h2 className="mt-2 font-display text-2xl font-semibold tracking-tight text-neutral-100 sm:text-3xl text-balance">
                Inspect solved workflows across the stack
              </h2>
            </div>
            <p className="text-sm text-neutral-400 tabular-nums">
              {normalizedQuery || selectedTags.length > 0
                ? `${filteredBlueprints.length} of ${blueprints.length} blueprints`
                : `${blueprints.length} blueprints available`}
            </p>
          </div>

          <StackDistributionSummary
            blueprints={blueprints}
            activeFilter={blueprintQuery}
            onSelectStack={setBlueprintQuery}
          />

          <BlueprintTagFilter
            blueprints={blueprints}
            selectedTags={selectedTags}
            onToggleTag={handleToggleTag}
            onClearTags={() => setSelectedTags([])}
          />

          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative w-full max-w-md">
              <label htmlFor="blueprint-filter" className="sr-only">
                Filter blueprints by project title or technology stack
              </label>
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-500"
                aria-hidden="true"
              />
              <input
                id="blueprint-filter"
                type="text"
                value={blueprintQuery}
                onChange={(e) => setBlueprintQuery(e.target.value)}
                placeholder="Filter by project title or stack..."
                className="w-full rounded-lg border border-white/[0.09] bg-[#121418] py-2.5 pl-10 pr-9 text-sm text-neutral-100 placeholder:text-neutral-500 focus:border-amber-500/60 focus:outline-none focus:ring-1 focus:ring-amber-500/40"
              />
              {blueprintQuery && (
                <button
                  type="button"
                  onClick={() => setBlueprintQuery('')}
                  aria-label="Clear blueprint filter"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-neutral-400 transition-colors hover:text-neutral-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.1] bg-[#121418] px-4 py-2.5 text-xs font-medium text-neutral-200 transition-colors hover:border-amber-500/40 hover:text-neutral-100 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
            >
              {exportedCsv ? (
                <>
                  <Check className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
                  <span>Exported CSV ({filteredBlueprints.length})</span>
                </>
              ) : (
                <>
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Export CSV ({filteredBlueprints.length})</span>
                </>
              )}
            </button>
          </div>

          <div className="overflow-x-auto rounded-xl border border-white/[0.09] bg-[#121418]">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-white/[0.08] text-xs font-medium text-neutral-400">
                  <th className="px-6 py-3.5">
                    <button
                      type="button"
                      onClick={() => handleSort('projectTitle')}
                      className="inline-flex items-center gap-1.5 text-neutral-400 hover:text-neutral-200 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded"
                    >
                      <span>Project</span>
                      <ArrowUpDown
                        className={`h-3.5 w-3.5 ${
                          sortColumn === 'projectTitle' ? 'text-amber-400' : 'text-neutral-500'
                        }`}
                        aria-hidden="true"
                      />
                    </button>
                  </th>
                  <th className="px-6 py-3.5">
                    <button
                      type="button"
                      onClick={() => handleSort('stack')}
                      className="inline-flex items-center gap-1.5 text-neutral-400 hover:text-neutral-200 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded"
                    >
                      <span>Target Stack</span>
                      <ArrowUpDown
                        className={`h-3.5 w-3.5 ${
                          sortColumn === 'stack' ? 'text-amber-400' : 'text-neutral-500'
                        }`}
                        aria-hidden="true"
                      />
                    </button>
                  </th>
                  <th className="px-6 py-3.5 text-right">
                    <button
                      type="button"
                      onClick={() => handleSort('steps')}
                      className="inline-flex items-center gap-1.5 ml-auto text-neutral-400 hover:text-neutral-200 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded"
                    >
                      <span>Steps</span>
                      <ArrowUpDown
                        className={`h-3.5 w-3.5 ${
                          sortColumn === 'steps' ? 'text-amber-400' : 'text-neutral-500'
                        }`}
                        aria-hidden="true"
                      />
                    </button>
                  </th>
                  <th className="px-6 py-3.5 text-right">Snippets</th>
                  <th className="px-6 py-3.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {filteredBlueprints.length > 0 ? (
                  filteredBlueprints.map((item) => {
                    const isActive = item.id === activeWorkflow.id;
                    return (
                      <tr key={item.id} className="hover:bg-white/[0.02] transition-colors">
                        <td className="px-6 py-4">
                          <button
                            type="button"
                            onClick={() => setModalWorkflow(item)}
                            className="text-left font-medium text-neutral-100 hover:text-amber-300 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded"
                          >
                            {item.projectTitle}
                          </button>
                          <p className="mt-0.5 text-xs text-neutral-400 line-clamp-1">
                            {item.summary}
                          </p>
                          {item.tags && item.tags.length > 0 && (
                            <div className="mt-2 flex flex-wrap items-center gap-1.5">
                              {item.tags.map((t) => (
                                <span
                                  key={t}
                                  className="rounded bg-white/[0.05] px-1.5 py-0.5 font-mono text-[10px] text-neutral-300"
                                >
                                  {t}
                                </span>
                              ))}
                            </div>
                          )}
                        </td>
                        <td className="px-6 py-4 text-xs text-neutral-300 whitespace-nowrap">
                          {item.stack}
                        </td>
                        <td className="px-6 py-4 text-right font-mono text-xs text-neutral-300 tabular-nums whitespace-nowrap">
                          {item.steps.length}
                        </td>
                        <td className="px-6 py-4 text-right font-mono text-xs text-neutral-300 tabular-nums whitespace-nowrap">
                          {item.snippets.length}
                        </td>
                        <td className="px-6 py-4 text-right whitespace-nowrap">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => handleDownloadRowJson(item)}
                              title="Download full workflow as JSON"
                              className="inline-flex items-center gap-1 rounded-md border border-white/[0.1] bg-[#121418] px-2.5 py-1.5 text-xs font-medium text-neutral-300 transition-colors hover:border-amber-500/40 hover:text-neutral-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                            >
                              <Download className="h-3 w-3" aria-hidden="true" />
                              <span>JSON</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSelectBlueprint(item.id)}
                              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                                isActive
                                  ? 'bg-amber-500/15 text-amber-300'
                                  : 'border border-white/[0.1] text-neutral-300 hover:text-neutral-100'
                              }`}
                            >
                              {isActive ? 'Loaded' : 'Load'}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={5} className="px-6 py-10 text-center">
                      <p className="text-sm text-neutral-300">
                        No blueprints match &ldquo;{blueprintQuery.trim()}&rdquo;.
                      </p>
                      <button
                        type="button"
                        onClick={() => setBlueprintQuery('')}
                        className="mt-3 rounded-md border border-white/[0.1] px-3.5 py-1.5 text-xs font-medium text-neutral-200 transition-colors hover:border-amber-500/40 hover:text-neutral-100 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                      >
                        Reset filter
                      </button>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* Seamless Integration Section */}
        <section id="integration" className="mx-auto max-w-6xl px-6 py-20 border-t border-white/[0.08]">
          <div className="grid gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:items-start">
            <div>
              <p className="text-xs font-medium tracking-wide text-amber-400">
                Seamless Integration
              </p>
              <h2 className="mt-2 font-display text-2xl font-semibold tracking-tight text-neutral-100 sm:text-3xl text-balance">
                Structured JSON outputs backed by server-side Gemini SDK
              </h2>
              <p className="mt-4 text-sm leading-relaxed text-neutral-400">
                Every workflow in this studio runs through a server-side Express route using the
                official TypeScript SDK with strict response schemas. Once a paid API key is
                attached in Settings &gt; Secrets, you can swap the server model identifier to
                unlock deeper reasoning tiers without changing client code.
              </p>
              <div className="mt-6 space-y-2 border-t border-white/[0.08] pt-5 text-xs text-neutral-400">
                <p>Server route · POST /api/workflow/solve</p>
                <p>Step expander · POST /api/workflow/refine-step</p>
                <p>Active runtime model · gemini-4-hydrogen</p>
              </div>
            </div>

            <div className="rounded-xl border border-white/[0.09] bg-[#121418] p-5">
              <div className="flex items-center justify-between border-b border-white/[0.07] pb-3">
                <span className="font-mono text-xs text-neutral-300">
                  server/workflow-client.ts
                </span>
                <button
                  type="button"
                  onClick={handleCopySdk}
                  className="inline-flex items-center gap-1.5 rounded-md border border-white/[0.09] px-3 py-1.5 text-xs font-medium text-neutral-300 transition-colors hover:text-neutral-100 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                >
                  {copiedSdk ? (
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
              </div>
              <pre className="mt-4 overflow-x-auto font-mono text-xs leading-relaxed text-neutral-200">
                <code>{INTEGRATION_SNIPPET}</code>
              </pre>
            </div>
          </div>
        </section>
        <BlueprintDetailModal
          workflow={modalWorkflow}
          isOpen={Boolean(modalWorkflow)}
          onClose={() => setModalWorkflow(null)}
          onLoadIntoWorkbench={(wf) => {
            handleSelectBlueprint(wf.id);
          }}
        />
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-white/[0.08] py-10">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-4 px-6 text-xs text-neutral-500 sm:flex-row sm:items-center">
          <span className="font-display text-sm font-semibold text-neutral-300">
            Carbon Studio
          </span>
          <div className="flex items-center gap-6">
            <a href="#overview" className="hover:text-neutral-300 transition-colors">
              Overview
            </a>
            <a href="#studio" className="hover:text-neutral-300 transition-colors">
              Workbench
            </a>
            <a href="#blueprints" className="hover:text-neutral-300 transition-colors">
              Blueprints
            </a>
            <a href="#integration" className="hover:text-neutral-300 transition-colors">
              Integration
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default App;
