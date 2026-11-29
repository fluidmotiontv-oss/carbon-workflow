import type { SolvedWorkflow } from '../types/workflow';

export const PROMPT_STARTERS: { label: string; idea: string; stack: SolvedWorkflow['stack'] }[] = [
  {
    label: 'Webhook Retry Queue',
    stack: 'TypeScript + Express',
    idea: 'Build a resilient webhook ingestion endpoint that verifies HMAC signatures, deduplicates delivery IDs, enqueues payloads into a dead-letter-aware retry queue with exponential backoff, and exposes delivery audit logs.',
  },
  {
    label: 'Multi-Tenant RBAC',
    stack: 'Next.js App Router',
    idea: 'Design a multi-tenant role-based access control layer with organization scoping, signed session claims, route-level permission guards, and an audit trail for privilege escalations.',
  },
  {
    label: 'SSE Document Pipeline',
    stack: 'TypeScript + Express',
    idea: 'Create an end-to-end document ingestion pipeline that chunks uploaded files, extracts structured metadata asynchronously, streams progress events over Server-Sent Events, and stores searchable records.',
  },
  {
    label: 'Idempotent Billing Sync',
    stack: 'Node.js Worker',
    idea: 'Architect a background billing reconciliation worker that consumes payment events idempotently, prevents double-ledger writes with advisory locks, and notifies downstream analytics hooks.',
  },
];

export const INITIAL_BLUEPRINTS: SolvedWorkflow[] = [
  {
    id: 'blueprint-webhook-queue',
    projectTitle: 'Resilient Webhook Ingestion & Retry Queue',
    summary:
      'Separates fast cryptographic signature verification on the HTTP edge from durable, exponential-backoff delivery workers so upstream webhook senders never time out during downstream spikes.',
    estimatedTotalTime: '2.5 hours to integrate',
    stack: 'TypeScript + Express',
    depth: 'deep',
    tags: ['Webhooks', 'Queue', 'Security', 'Reliability'],
    architecture: [
      {
        name: 'Signature Edge Verifier',
        responsibility: 'Validates raw-body HMAC-SHA256 headers and rejects replay timestamps older than 5 minutes.',
        technology: 'Express Raw Body + Node crypto.timingSafeEqual',
      },
      {
        name: 'Idempotency Gate',
        responsibility: 'Records X-Delivery-Id in an atomic store before acknowledging 202 Accepted.',
        technology: 'Redis SET NX EX / SQL Unique Index',
      },
      {
        name: 'Backoff Dispatch Worker',
        responsibility: 'Processes queued events with jittered exponential delays and routes exhausted jobs to a dead-letter table.',
        technology: 'Typed Async Worker Loop',
      },
      {
        name: 'Delivery Audit Log',
        responsibility: 'Persists attempt counts, HTTP response codes, and latency per event for replay inspection.',
        technology: 'Append-Only Event Ledger',
      },
    ],
    steps: [
      {
        stepNumber: 1,
        title: 'Capture Raw Payload & Verify HMAC Signature',
        objective: 'Preserve exact request bytes before JSON parsing so signature digests match byte-for-byte.',
        inputs: ['HTTP POST request', 'X-Signature-256 header', 'Webhook signing secret'],
        outputs: ['Verified raw Buffer', 'Parsed event envelope'],
        verificationCheck: 'Unit test with tampered whitespace fails with HTTP 401 and constant-time comparison.',
        estimatedEffort: '25 mins',
      },
      {
        stepNumber: 2,
        title: 'Enforce Replay Window & Delivery Deduplication',
        objective: 'Reject stale timestamps and guarantee each delivery ID enters the queue at most once.',
        inputs: ['X-Delivery-Id header', 'X-Timestamp header'],
        outputs: ['Idempotent enqueue confirmation', 'HTTP 202 response in < 15ms'],
        verificationCheck: 'Sending the same delivery ID twice returns 202 both times while inserting only 1 queue record.',
        estimatedEffort: '30 mins',
      },
      {
        stepNumber: 3,
        title: 'Execute Worker with Exponential Backoff & Jitter',
        objective: 'Process downstream side effects safely and schedule retries at 2^attempt seconds plus jitter.',
        inputs: ['Queued job payload', 'Attempt counter', 'Max retry threshold'],
        outputs: ['Completed delivery record', 'Or Dead-Letter Queue entry after 5 attempts'],
        verificationCheck: 'Simulate 503 downstream responses and confirm 5 spaced attempts before DLQ transition.',
        estimatedEffort: '45 mins',
      },
      {
        stepNumber: 4,
        title: 'Expose Dead-Letter Inspection & Manual Replay',
        objective: 'Allow operators to inspect failed payloads and re-enqueue fixed jobs without losing audit history.',
        inputs: ['DLQ job ID', 'Operator replay trigger'],
        outputs: ['Reset attempt count', 'New active queue job'],
        verificationCheck: 'Replaying a dead-letter item transitions status from failed to pending and emits audit entry.',
        estimatedEffort: '30 mins',
      },
    ],
    snippets: [
      {
        filename: 'src/middleware/verifyWebhook.ts',
        language: 'typescript',
        purpose: 'Constant-time HMAC-SHA256 verification and replay-window guard.',
        integrationNotes: 'Mount with express.raw({ type: "application/json" }) before global express.json().',
        code: `import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';

const MAX_DRIFT_SECONDS = 300;

export function verifyWebhookSignature(secret: string) {
  return (req: Request, res: Response, next: NextFunction) => {
    const signature = req.header('x-signature-256');
    const timestampHeader = req.header('x-webhook-timestamp');

    if (!signature || !timestampHeader || !Buffer.isBuffer(req.body)) {
      return res.status(401).json({ error: 'Missing signature headers or raw body' });
    }

    const timestamp = Number(timestampHeader);
    const nowSeconds = Math.floor(Date.now() / 1000);
    if (!Number.isFinite(timestamp) || Math.abs(nowSeconds - timestamp) > MAX_DRIFT_SECONDS) {
      return res.status(401).json({ error: 'Webhook timestamp outside allowed drift window' });
    }

    const signedPayload = \`\${timestamp}.\${req.body.toString('utf8')}\`;
    const expected = 'sha256=' + crypto.createHmac('sha256', secret).update(signedPayload).digest('hex');

    const sigBuf = Buffer.from(signature, 'utf8');
    const expBuf = Buffer.from(expected, 'utf8');

    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return res.status(401).json({ error: 'Invalid webhook signature' });
    }

    next();
  };
}`,
      },
      {
        filename: 'src/workers/retryQueue.ts',
        language: 'typescript',
        purpose: 'Exponential backoff dispatcher with deterministic jitter and dead-letter routing.',
        integrationNotes: 'Inject your persistent store adapter implementing save/markComplete/moveToDeadLetter.',
        code: `export interface WebhookJob {
  id: string;
  deliveryId: string;
  eventType: string;
  payload: unknown;
  attempt: number;
  nextRunAt: number;
}

const MAX_ATTEMPTS = 5;

export function computeNextRetryDelayMs(attempt: number): number {
  const baseMs = Math.pow(2, attempt) * 1000;
  const jitterMs = Math.floor(Math.random() * 450);
  return Math.min(baseMs + jitterMs, 60_000);
}

export async function dispatchWithBackoff(
  job: WebhookJob,
  handler: (job: WebhookJob) => Promise<void>,
  onRetry: (updated: WebhookJob) => Promise<void>,
  onDeadLetter: (job: WebhookJob, reason: string) => Promise<void>,
): Promise<'completed' | 'requeued' | 'dead_letter'> {
  try {
    await handler(job);
    return 'completed';
  } catch (err) {
    const reason = err instanceof Error ? err.message : 'Unknown worker error';
    const nextAttempt = job.attempt + 1;

    if (nextAttempt >= MAX_ATTEMPTS) {
      await onDeadLetter(job, reason);
      return 'dead_letter';
    }

    await onRetry({
      ...job,
      attempt: nextAttempt,
      nextRunAt: Date.now() + computeNextRetryDelayMs(nextAttempt),
    });
    return 'requeued';
  }
}`,
      },
      {
        filename: 'src/routes/webhooks.ts',
        language: 'typescript',
        purpose: 'Express ingestion route combining signature validation, idempotency check, and immediate 202 acknowledgment.',
        integrationNotes: 'Wire into your main Express router under /api/webhooks.',
        code: `import express from 'express';
import { verifyWebhookSignature } from '../middleware/verifyWebhook';

export function createWebhookRouter(
  secret: string,
  seenDeliveries: Set<string>,
  enqueue: (deliveryId: string, payload: unknown) => Promise<void>,
) {
  const router = express.Router();

  router.post(
    '/ingest',
    express.raw({ type: 'application/json' }),
    verifyWebhookSignature(secret),
    async (req, res) => {
      const deliveryId = req.header('x-delivery-id');
      if (!deliveryId) {
        return res.status(400).json({ error: 'Missing x-delivery-id header' });
      }

      if (seenDeliveries.has(deliveryId)) {
        return res.status(202).json({ status: 'duplicate_ignored', deliveryId });
      }

      const payload = JSON.parse((req.body as Buffer).toString('utf8'));
      seenDeliveries.add(deliveryId);
      await enqueue(deliveryId, payload);

      return res.status(202).json({ status: 'queued', deliveryId });
    },
  );

  return router;
}`,
      },
    ],
  },
  {
    id: 'blueprint-sse-pipeline',
    projectTitle: 'Streaming SSE Document Ingestion Pipeline',
    summary:
      'Coordinates multi-stage document chunking, schema-validated metadata extraction, and real-time Server-Sent Events progress updates over a single persistent HTTP stream.',
    estimatedTotalTime: '2 hours to integrate',
    stack: 'TypeScript + Express',
    depth: 'standard',
    tags: ['Streaming', 'SSE', 'Parsing', 'Pipelines'],
    architecture: [
      {
        name: 'Stream Session Broker',
        responsibility: 'Manages SSE response headers, heartbeats, and client disconnect cleanup.',
        technology: 'Express SSE + AbortController',
      },
      {
        name: 'Deterministic Chunker',
        responsibility: 'Splits large markdown or plain text documents along heading boundaries with overlap.',
        technology: 'Sliding Window Tokenizer',
      },
      {
        name: 'Batch Extractor',
        responsibility: 'Runs bounded-concurrency extraction tasks across chunks and emits stage events.',
        technology: 'Async Concurrency Pool (p-limit pattern)',
      },
    ],
    steps: [
      {
        stepNumber: 1,
        title: 'Establish Heartbeat SSE Channel',
        objective: 'Open a non-buffered event stream and clean up worker listeners if the client closes the tab.',
        inputs: ['HTTP GET/POST stream request', 'Request AbortSignal'],
        outputs: ['Active SSE writer', 'Teardown hook'],
        verificationCheck: 'Closing browser connection triggers AbortSignal and halts remaining chunk processing.',
        estimatedEffort: '20 mins',
      },
      {
        stepNumber: 2,
        title: 'Split Input into Boundary-Aware Chunks',
        objective: 'Avoid breaking paragraphs or code blocks mid-sentence while staying within token limits.',
        inputs: ['Raw document string', 'Max chunk size (1,800 chars)'],
        outputs: ['Ordered DocumentChunk[] with byte offsets'],
        verificationCheck: 'Reassembling non-overlapping slices reproduces 100% of original document characters.',
        estimatedEffort: '25 mins',
      },
      {
        stepNumber: 3,
        title: 'Run Concurrency-Bounded Stage Workers',
        objective: 'Process up to 3 chunks concurrently and emit structured progress events after each completion.',
        inputs: ['DocumentChunk[]', 'Concurrency limit = 3'],
        outputs: ['progress SSE events', 'Final merged metadata manifest'],
        verificationCheck: 'Events arrive monotonically with completedCount incrementing from 1 to N.',
        estimatedEffort: '40 mins',
      },
    ],
    snippets: [
      {
        filename: 'src/lib/sseStream.ts',
        language: 'typescript',
        purpose: 'Resilient Server-Sent Events helper with proxy-safe headers and keepalive ping.',
        integrationNotes: 'Disable response compression middleware for SSE routes so chunks flush immediately.',
        code: `import type { Request, Response } from 'express';

export interface SseWriter {
  send: (event: string, data: unknown) => void;
  close: () => void;
  isClosed: () => boolean;
}

export function createSseStream(req: Request, res: Response): SseWriter {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders();

  let closed = false;
  const heartbeat = setInterval(() => {
    if (!closed) {
      res.write(': keepalive\\n\\n');
    }
  }, 15_000);

  req.on('close', () => {
    closed = true;
    clearInterval(heartbeat);
  });

  return {
    send(event: string, data: unknown) {
      if (closed) return;
      res.write(\`event: \${event}\\ndata: \${JSON.stringify(data)}\\n\\n\`);
    },
    close() {
      if (closed) return;
      closed = true;
      clearInterval(heartbeat);
      res.end();
    },
    isClosed: () => closed,
  };
}`,
      },
      {
        filename: 'src/lib/chunkDocument.ts',
        language: 'typescript',
        purpose: 'Paragraph-preserving document chunker with configurable overlap.',
        integrationNotes: 'Call before dispatching extraction workers to cap per-request payload size.',
        code: `export interface TextChunk {
  index: number;
  content: string;
  startOffset: number;
}

export function chunkDocument(text: string, maxChars = 1800, overlap = 180): TextChunk[] {
  const chunks: TextChunk[] = [];
  let cursor = 0;
  let index = 0;

  while (cursor < text.length) {
    let end = Math.min(cursor + maxChars, text.length);
    if (end < text.length) {
      const breakPoint = text.lastIndexOf('\\n\\n', end);
      if (breakPoint > cursor + maxChars * 0.5) {
        end = breakPoint + 2;
      }
    }

    chunks.push({
      index,
      content: text.slice(cursor, end).trim(),
      startOffset: cursor,
    });

    if (end >= text.length) break;
    cursor = Math.max(end - overlap, cursor + 1);
    index += 1;
  }

  return chunks;
}`,
      },
    ],
  },
];
