import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const ACTIVE_MODEL = 'gemini-4-hydrogen';

function createAiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function extractStatusCode(error: unknown): number {
  if (error && typeof error === 'object') {
    const maybeErr = error as { status?: number; code?: number };
    if (typeof maybeErr.status === 'number' && maybeErr.status >= 400 && maybeErr.status < 600) {
      return maybeErr.status;
    }
    if (typeof maybeErr.code === 'number' && maybeErr.code >= 400 && maybeErr.code < 600) {
      return maybeErr.code;
    }
  }
  return 500;
}

function formatApiError(error: unknown): { status: number; message: string } {
  const status = extractStatusCode(error);
  const rawMessage = error instanceof Error ? error.message : 'Unexpected server error';

  if (status === 401 || status === 403 || rawMessage.includes('API_KEY_INVALID') || rawMessage.includes('PERMISSION_DENIED')) {
    return {
      status: 403,
      message: 'API key rejected or missing permission. Verify your GEMINI_API_KEY in Settings > Secrets.',
    };
  }

  if (status === 429 || rawMessage.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      message: 'Rate limit or quota reached for the active API key. Wait briefly or check your key tier in Settings > Secrets.',
    };
  }

  return {
    status,
    message: rawMessage,
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      model: ACTIVE_MODEL,
      configured: Boolean(process.env.GEMINI_API_KEY),
    });
  });

  app.post('/api/workflow/solve', async (req: Request, res: Response) => {
    const ai = createAiClient();
    if (!ai) {
      return res.status(500).json({
        error: 'GEMINI_API_KEY is not configured on the server. Add it in Settings > Secrets.',
      });
    }

    const { idea, stack, depth } = req.body as {
      idea?: string;
      stack?: string;
      depth?: 'standard' | 'deep';
    };

    if (!idea || typeof idea !== 'string' || idea.trim().length < 10) {
      return res.status(400).json({
        error: 'Please describe your project idea or workflow in at least 10 characters.',
      });
    }

    const targetStack = typeof stack === 'string' && stack.trim() ? stack.trim() : 'TypeScript + Express';
    const reasoningLevel = depth === 'deep' ? ThinkingLevel.XHIGH : ThinkingLevel.HIGH;
    const startedAt = Date.now();

    try {
      const response = await ai.models.generateContent({
        model: ACTIVE_MODEL,
        contents: `Target implementation stack: ${targetStack}\n\nProject or workflow specification:\n${idea.trim()}`,
        config: {
          systemInstruction:
            'You are a principal software architect. Decompose the user specification into an end-to-end, production-grade multi-step engineering workflow, a concise system architecture breakdown, and 2 to 4 actionable, self-contained, copy-ready code snippets tailored to the requested target stack. Ensure every step has concrete inputs, outputs, and an explicit verification check. Keep code clean, strictly typed, and free of placeholder TODO comments.',
          thinkingConfig: {
            thinkingLevel: reasoningLevel,
          },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              projectTitle: {
                type: Type.STRING,
                description: 'Concise engineering title for the solved project.',
              },
              summary: {
                type: Type.STRING,
                description: 'Two-sentence architectural summary explaining the core design.',
              },
              estimatedTotalTime: {
                type: Type.STRING,
                description: 'Realistic implementation estimate such as "3 hours to integrate".',
              },
              tags: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: '3 to 5 short technical category tags for this workflow.',
              },
              architecture: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    name: { type: Type.STRING },
                    responsibility: { type: Type.STRING },
                    technology: { type: Type.STRING },
                  },
                  required: ['name', 'responsibility', 'technology'],
                },
              },
              steps: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    stepNumber: { type: Type.INTEGER },
                    title: { type: Type.STRING },
                    objective: { type: Type.STRING },
                    inputs: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                    },
                    outputs: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                    },
                    verificationCheck: { type: Type.STRING },
                    estimatedEffort: { type: Type.STRING },
                  },
                  required: [
                    'stepNumber',
                    'title',
                    'objective',
                    'inputs',
                    'outputs',
                    'verificationCheck',
                    'estimatedEffort',
                  ],
                },
              },
              snippets: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    filename: { type: Type.STRING },
                    language: { type: Type.STRING },
                    purpose: { type: Type.STRING },
                    code: { type: Type.STRING },
                    integrationNotes: { type: Type.STRING },
                  },
                  required: ['filename', 'language', 'purpose', 'code', 'integrationNotes'],
                },
              },
            },
            required: [
              'projectTitle',
              'summary',
              'estimatedTotalTime',
              'tags',
              'architecture',
              'steps',
              'snippets',
            ],
          },
        },
      });

      const rawText = response.text;
      if (!rawText) {
        return res.status(502).json({
          error: 'Model returned an empty response. Please try refining your prompt.',
        });
      }

      const parsed = JSON.parse(rawText);
      return res.json({
        id: `wf-${Date.now()}`,
        stack: targetStack,
        depth: depth === 'deep' ? 'deep' : 'standard',
        durationMs: Date.now() - startedAt,
        model: ACTIVE_MODEL,
        ...parsed,
      });
    } catch (error) {
      const formatted = formatApiError(error);
      return res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/workflow/refine-step', async (req: Request, res: Response) => {
    const ai = createAiClient();
    if (!ai) {
      return res.status(500).json({
        error: 'GEMINI_API_KEY is not configured on the server. Add it in Settings > Secrets.',
      });
    }

    const { projectTitle, stack, stepTitle, stepObjective, instruction } = req.body as {
      projectTitle?: string;
      stack?: string;
      stepTitle?: string;
      stepObjective?: string;
      instruction?: string;
    };

    if (!stepTitle || !stepObjective) {
      return res.status(400).json({ error: 'Step title and objective are required.' });
    }

    try {
      const response = await ai.models.generateContent({
        model: ACTIVE_MODEL,
        contents: `Project: ${projectTitle ?? 'Workflow System'}\nStack: ${stack ?? 'TypeScript + Express'}\nStep: ${stepTitle}\nObjective: ${stepObjective}\nAdditional focus: ${instruction?.trim() || 'Provide an immediately usable implementation file and list critical production edge cases.'}`,
        config: {
          systemInstruction:
            'You are a senior systems engineer. Generate one complete, production-ready module implementing the specified workflow step, plus concise edge-case hardening checks.',
          thinkingConfig: {
            thinkingLevel: ThinkingLevel.HIGH,
          },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              filename: { type: Type.STRING },
              language: { type: Type.STRING },
              explanation: { type: Type.STRING },
              code: { type: Type.STRING },
              edgeCases: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
            },
            required: ['filename', 'language', 'explanation', 'code', 'edgeCases'],
          },
        },
      });

      const rawText = response.text;
      if (!rawText) {
        return res.status(502).json({ error: 'Empty response while expanding step.' });
      }

      return res.json(JSON.parse(rawText));
    } catch (error) {
      const formatted = formatApiError(error);
      return res.status(formatted.status).json({ error: formatted.message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
