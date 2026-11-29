import { useState } from 'react';
import { ArrowRight, Check, Copy, Layers } from 'lucide-react';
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

  const activeWorkflow =
    blueprints.find((item) => item.id === activeWorkflowId) ?? blueprints[0];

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
          <div className="mb-8 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-medium tracking-wide text-amber-400">
                Saved & Reference Blueprints
              </p>
              <h2 className="mt-2 font-display text-2xl font-semibold tracking-tight text-neutral-100 sm:text-3xl text-balance">
                Inspect solved workflows across the stack
              </h2>
            </div>
            <p className="text-sm text-neutral-400 tabular-nums">
              {blueprints.length} blueprints available
            </p>
          </div>

          <div className="overflow-x-auto rounded-xl border border-white/[0.09] bg-[#121418]">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-white/[0.08] text-xs font-medium text-neutral-400">
                  <th className="px-6 py-3.5">Project</th>
                  <th className="px-6 py-3.5">Target Stack</th>
                  <th className="px-6 py-3.5 text-right">Steps</th>
                  <th className="px-6 py-3.5 text-right">Snippets</th>
                  <th className="px-6 py-3.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {blueprints.map((item) => {
                  const isActive = item.id === activeWorkflow.id;
                  return (
                    <tr key={item.id} className="hover:bg-white/[0.02] transition-colors">
                      <td className="px-6 py-4">
                        <p className="font-medium text-neutral-100">{item.projectTitle}</p>
                        <p className="mt-0.5 text-xs text-neutral-400 line-clamp-1">
                          {item.summary}
                        </p>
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
                        <button
                          type="button"
                          onClick={() => handleSelectBlueprint(item.id)}
                          className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                            isActive
                              ? 'bg-amber-500/15 text-amber-300'
                              : 'border border-white/[0.1] text-neutral-300 hover:text-neutral-100'
                          }`}
                        >
                          {isActive ? 'Loaded' : 'Load Blueprint'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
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
