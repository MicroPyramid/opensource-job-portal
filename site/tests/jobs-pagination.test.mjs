// Run after building the site: node --test tests/jobs-pagination.test.mjs
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { test } from 'node:test';
import { handler } from '../build/handler.js';

test('jobs and the selected page render before hydration', async (t) => {
  const request = globalThis.fetch;
  t.mock.method(globalThis, 'fetch', async (input) => {
    const url = new URL(input.url ?? input);
    if (url.pathname.endsWith('/jobs/filter-options/')) {
      return Response.json({ locations: [], skills: [], industries: [], education: [], job_types: [] });
    }
    assert.ok(url.pathname.endsWith('/jobs/'));
    const page = Number(url.searchParams.get('page'));
    return Response.json({
      count: 200,
      results: [{ id: page, slug: 'role-' + page, title: 'Developer', company_name: 'Example' }]
    });
  });

  const server = createServer(handler).listen(0, '127.0.0.1');
  t.after(() => server.close());
  await once(server, 'listening');
  for (const [page, start] of [[1, 1], [6, 4], [10, 6]]) {
    const response = await request(`http://127.0.0.1:${server.address().port}/jobs?page=${page}`);
    assert.equal(response.status, 200);
    const html = await response.text();
    assert.ok(html.includes(`href="/jobs/role-${page}"`));
    assert.match(html, new RegExp(`<button[^>]*aria-current="page"[^>]*>\\s*${page}\\s*</button>`));
    const buttons = [...html.matchAll(/<button[^>]*>\s*(\d+)\s*<\/button>/g)];
    assert.deepEqual(buttons.map(match => Number(match[1])), [start, start + 1, start + 2, start + 3, start + 4]);
  }
});
