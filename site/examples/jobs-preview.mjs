// Read-only fixture for the /jobs list. Only the initial request leaves this machine.
import { createServer } from 'node:http';

const response = await fetch('https://api.thejobsapi.com/v1/demo/jobs?limit=100', {
  signal: AbortSignal.timeout(15000)
});
if (!response.ok) throw new Error(`Feed request failed (HTTP ${response.status})`);
const { jobs } = await response.json();
const rows = jobs.map(job => ({
  id: job.id,
  slug: `preview-${job.id}`,
  title: job.title,
  company_name: job.organization,
  location_display: job.locations.map(place => place.label).filter(Boolean).join(', '),
  job_type: job.employment_types.join(', ') || 'Unspecified',
  salary_display: 'Preview',
  experience_display: 'Preview',
  applicants_count: 'Unknown',
  accepts_applications: job.status === 'active'
}));

createServer((req, res) => {
  const { pathname, searchParams } = new URL(req.url, 'http://127.0.0.1');
  res.setHeader('Content-Type', 'application/json');
  if (req.method !== 'GET') return res.writeHead(405).end('{}');
  if (pathname === '/api/v1/jobs/filter-options/') {
    return res.end(JSON.stringify({ locations: [], skills: [], industries: [], education: [], job_types: [] }));
  }
  if (pathname !== '/api/v1/jobs/') return res.writeHead(404).end('{}');

  const term = (searchParams.get('search') || '').trim().toLowerCase();
  const matches = rows.filter(row => [row.title, row.company_name].some(s => s.toLowerCase().includes(term)));
  const size = Math.min(100, Math.max(1, parseInt(searchParams.get('page_size'), 10) || 20));
  const page = Math.max(1, parseInt(searchParams.get('page'), 10) || 1);
  const start = (page - 1) * size;
  res.end(JSON.stringify({ count: matches.length, results: matches.slice(start, start + size) }));
}).listen(38461, '127.0.0.1', () => {
  console.log(`Previewing ${rows.length} jobs at http://127.0.0.1:38461/api/v1/jobs/`);
});
