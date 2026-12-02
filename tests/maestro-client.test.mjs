import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';

import {
  MAESTRO_ROUTES,
  buildAuthoredPlan,
  buildCreativeContextBody,
  extractJobMedia,
  isTerminalJobStatus,
  maestroWorkflow,
  parseContextId,
  parseJobId,
  parseJobStatus,
  parsePrepared,
} from '../src/lib/maestro.ts';

test('the routes are the ones Maestro actually serves', () => {
  assert.equal(MAESTRO_ROUTES.creativeContext, '/api/v1/agent-access/creative-context');
  assert.equal(MAESTRO_ROUTES.prepareAuthored, '/api/v1/agent-access/prepare-authored');
  assert.equal(MAESTRO_ROUTES.submitAuthored, '/api/v1/agent-access/submit-authored');
  assert.equal(MAESTRO_ROUTES.job, '/api/v1/agent-access/jobs/{job_id}');
  assert.equal(MAESTRO_ROUTES.directorStart, '/api/v1/director/pipeline/start');
});

test('a job picks the workflow that matches its kind', () => {
  assert.equal(maestroWorkflow('image'), 'image.generate');
  assert.equal(maestroWorkflow('video'), 'video.frames');
});

test('the creative context carries a bounded settings object and the brief', () => {
  const body = buildCreativeContextBody({
    prompt: 'a red ball on a wooden floor',
    kind: 'image',
    width: 832,
    height: 1216,
    steps: 30,
    cfg: 7,
    negative: 'low quality',
    seed: 42,
  });
  assert.equal(body.workflow, 'image.generate');
  assert.equal(body.brief, 'a red ball on a wooden floor');
  assert.deepEqual(body.params, {
    width: 832,
    height: 1216,
    steps: 30,
    cfg: 7,
    seed: 42,
    negative_prompt: 'low quality',
  });
});

test('a named model is sent as model_type', () => {
  const body = buildCreativeContextBody({ prompt: 'x', kind: 'image', model: 'flux2_klein_9b' });
  assert.equal(body.model_type, 'flux2_klein_9b');
});

test('the authored plan repeats the context id it was built for', () => {
  const plan = buildAuthoredPlan({ prompt: 'x', kind: 'image' }, 'ctx-123');
  assert.equal(plan.context_id, 'ctx-123');
  assert.equal(plan.prompt, 'x');
});

test('a context id is read from the response', () => {
  assert.equal(parseContextId({ context_id: 'abc' }), 'abc');
  assert.equal(parseContextId({ context: { id: 'def' } }), 'def');
  assert.equal(parseContextId({}), undefined);
  assert.equal(parseContextId(null), undefined);
});

test('a prepared plan keeps its settings and its rejection reasons', () => {
  const parsed = parsePrepared({
    prepared_id: 'p1',
    prepared: { params: { model_type: 'flux2_klein_9b', steps: 8 } },
    reasons: [{ reason: 'duration too short' }],
  });
  assert.equal(parsed.preparedId, 'p1');
  assert.equal(parsed.settings.model_type, 'flux2_klein_9b');
  assert.deepEqual(parsed.reasons, ['duration too short']);
});

test('a job id is read from the submit response', () => {
  assert.equal(parseJobId({ job_id: 'j1' }), 'j1');
  assert.equal(parseJobId({ job: { id: 'j2' } }), 'j2');
  assert.equal(parseJobId({}), undefined);
});

test('only a finished job is terminal', () => {
  assert.equal(isTerminalJobStatus('completed'), true);
  assert.equal(isTerminalJobStatus('succeeded'), true);
  assert.equal(isTerminalJobStatus('failed'), true);
  assert.equal(isTerminalJobStatus('uncertain'), true);
  assert.equal(isTerminalJobStatus('running'), false);
  assert.equal(isTerminalJobStatus('pending'), false);
  assert.equal(isTerminalJobStatus(undefined), false);
});

test('a job status is read from either field', () => {
  assert.equal(parseJobStatus({ status: 'COMPLETED' }), 'completed');
  assert.equal(parseJobStatus({ state: 'failed' }), 'failed');
  assert.equal(parseJobStatus({}), undefined);
});

test('finished media is found in a job record', () => {
  const media = extractJobMedia({
    status: 'completed',
    outputs: [{ url: '/media/out.png', filename: 'out.png' }],
  });
  assert.equal(media.url, '/media/out.png');
  assert.equal(media.mime, 'image/png');
});

test('a video output is typed as video', () => {
  const media = extractJobMedia({ outputs: [{ filename: 'clip.mp4' }] });
  assert.equal(media.mime, 'video/mp4');
});

test('a record with no media yields nothing', () => {
  assert.equal(extractJobMedia({ status: 'running' }), null);
});

test('the client walks the handshake against a stub Maestro', async () => {
  const seen = [];
  const server = http.createServer((req, res) => {
    let raw = '';
    req.on('data', (chunk) => { raw += chunk; });
    req.on('end', () => {
      seen.push({ path: req.url, body: raw ? JSON.parse(raw) : null });
      res.setHeader('Content-Type', 'application/json');
      if (req.url === MAESTRO_ROUTES.creativeContext) {
        res.end(JSON.stringify({ context_id: 'ctx-1' }));
        return;
      }
      if (req.url === MAESTRO_ROUTES.prepareAuthored) {
        res.end(JSON.stringify({ prepared_id: 'prep-1', prepared: { params: { model_type: 'flux2_klein_9b' } } }));
        return;
      }
      if (req.url === MAESTRO_ROUTES.submitAuthored) {
        res.end(JSON.stringify({ job_id: 'job-1' }));
        return;
      }
      if (req.url === '/api/v1/agent-access/jobs/job-1') {
        res.end(JSON.stringify({ status: 'completed', outputs: [{ url: '/media/final.png', filename: 'final.png' }] }));
        return;
      }
      res.statusCode = 404;
      res.end('{}');
    });
  });

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  try {
    const { MaestroClient } = await import('../electron/main/maestro-client.ts');
    const client = new MaestroClient({ baseUrl: `http://127.0.0.1:${port}` });
    const result = await client.generate({ prompt: 'a red ball', kind: 'image' });

    assert.equal(result.url, '/media/final.png');
    assert.equal(result.plan.model, 'flux2_klein_9b');
    assert.deepEqual(
      seen.map((row) => row.path),
      [
        MAESTRO_ROUTES.creativeContext,
        MAESTRO_ROUTES.prepareAuthored,
        MAESTRO_ROUTES.creativeContext,
        MAESTRO_ROUTES.prepareAuthored,
        MAESTRO_ROUTES.submitAuthored,
        '/api/v1/agent-access/jobs/job-1',
      ],
    );
    assert.equal(seen[1].body.context_id, 'ctx-1');
    assert.equal(seen[1].body.plan.context_id, 'ctx-1');
    assert.equal(seen[3].body.plan.prompt, 'a red ball');
    assert.equal(seen[4].body.prepared_id, 'prep-1');
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
