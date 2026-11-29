export type TargetStack =
  | 'TypeScript + Express'
  | 'Next.js App Router'
  | 'Python FastAPI'
  | 'Node.js Worker';

export type ReasoningDepth = 'standard' | 'deep';

export interface ArchitectureComponent {
  name: string;
  responsibility: string;
  technology: string;
}

export interface WorkflowStep {
  stepNumber: number;
  title: string;
  objective: string;
  inputs: string[];
  outputs: string[];
  verificationCheck: string;
  estimatedEffort: string;
}

export interface CodeSnippet {
  filename: string;
  language: string;
  purpose: string;
  code: string;
  integrationNotes: string;
}

export interface SolvedWorkflow {
  id: string;
  projectTitle: string;
  summary: string;
  estimatedTotalTime: string;
  stack: TargetStack;
  depth: ReasoningDepth;
  architecture: ArchitectureComponent[];
  steps: WorkflowStep[];
  snippets: CodeSnippet[];
  durationMs?: number;
  model?: string;
  tags: string[];
}

export interface RefinedStepResult {
  filename: string;
  language: string;
  explanation: string;
  code: string;
  edgeCases: string[];
}
