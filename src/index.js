import Resolver from '@forge/resolver';
import api, { route } from '@forge/api';

const resolver = new Resolver();
const YEAR = 'ay-2026-27';
const criteria = [
  'Curricular aspects', 'Teaching, learning and evaluation', 'Research and extension',
  'Infrastructure and resources', 'Student support and progression',
  'Governance and leadership', 'Values and best practices',
].map((name, i) => ({ id: i + 1, name, need: 2, label: `pr-c${i + 1}` }));

async function read(response, what) {
  if (!response.ok) {
    console.error(what, response.status, await response.text());
    throw new Error(what);
  }
  return response.json();
}

async function openTasks(extra = '') {
  const jql = `labels = "proofready" AND statusCategory != Done${extra}`;
  const res = await api.asUser().requestJira(
    route`/rest/api/3/search/jql?jql=${jql}&fields=labels&maxResults=100`);
  return (await read(res, 'Jira search failed')).issues;
}

async function evidencePages() {
  const cql = `type = page AND label in (${criteria.map((c) => `"${c.label}"`).join(',')})`;
  const res = await api.asUser().requestConfluence(
    route`/wiki/rest/api/content/search?cql=${cql}&expand=metadata.labels,body.storage&limit=100`);
  return (await read(res, 'Confluence search failed')).results;
}

const DATE = /\b\d{1,2}[\/\-.]\d{1,2}[\/\-.]\d{2,4}\b|\b\d{1,2}\s+[A-Za-z]{3,9}\s+20\d\d\b|\b[A-Za-z]{3,9}\s+\d{1,2},?\s+20\d\d\b/;

// Returns a short reason if the page is not usable as evidence, or '' if it is fine.
function qualityProblem(html) {
  const text = html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  if (text.split(' ').filter(Boolean).length < 40) return 'Incomplete: too short to be evidence';
  if (!DATE.test(text)) return 'Incomplete: no date found';
  if (!/(signature|signed by|approved by)/i.test(text)) return 'Incomplete: no signature or approval line';
  return '';
}

function evaluate(results, tasks) {
  return criteria.map((c) => {
    const pages = results
      .map((p) => ({ p, labels: p.metadata.labels.results.map((l) => l.name) }))
      .filter(({ labels }) => labels.includes(c.label))
      .map(({ p, labels }) => ({
        title: p.title,
        url: `/wiki${p._links.webui}`,
        state: !labels.includes(YEAR) ? 'Old or no year'
          : !labels.includes('approved') ? 'Needs approval'
          : qualityProblem(p.body && p.body.storage ? p.body.storage.value : '') || 'Counted',
      }));
    const have = Math.min(pages.filter((p) => p.state === 'Counted').length, c.need);
    const task = tasks.find((t) => t.fields.labels.includes(c.label));
    return { id: c.id, name: c.name, need: c.need, have, pages, task: task ? task.key : null };
  });
}

const sentence = (topic) => `<p>This record documents ${topic} for the academic year 2026-27. It was prepared by the department coordinator and reviewed in the internal quality assurance meeting. All figures were checked against the original registers before filing, and supporting documents are stored with the department office.</p><p>Date: 12 August 2026</p>`;
const full = (topic) => `${sentence(topic)}<p>Approved by: Dr. A. Sharma, Principal. Signature on file.</p>`;
const SAMPLES = [
  ['Syllabus revision minutes 2026-27', ['pr-c1', YEAR, 'approved'], full('the syllabus revision meetings')],
  ['Curriculum feedback summary 2026-27', ['pr-c1', YEAR, 'approved'], full('student and employer curriculum feedback')],
  ['Result analysis 2026-27', ['pr-c2', YEAR, 'approved'], full('semester result analysis')],
  ['Result analysis 2024-25', ['pr-c2', 'ay-2024-25', 'approved'], full('semester result analysis')],
  ['Research paper index list', ['pr-c3', YEAR], full('indexed research publications')],
  ['Laboratory audit report 2026-27', ['pr-c4', YEAR, 'approved'], sentence('the laboratory equipment audit')],
  ['Library resources audit 2026-27', ['pr-c4', YEAR, 'approved'], full('the library resources audit')],
  ['Placement and higher studies record', ['pr-c5', YEAR, 'approved'], full('placement and higher studies outcomes')],
  ['Scholarship distribution list', ['pr-c5', YEAR], full('scholarship distribution')],
  ['Green campus audit 2026-27', ['pr-c7', YEAR, 'approved'], '<p>Course syllabus for AY 2026-27</p>'],
];

async function pickIssueType(key) {
  const res = await api.asUser().requestJira(route`/rest/api/3/issue/createmeta/${key}/issuetypes`);
  const data = await read(res, 'Could not read work types');
  const types = (data.issueTypes || data.values || []).filter((t) => !t.subtask);
  const task = types.find((t) => t.name === 'Task') || types[0];
  if (!task) throw new Error('No work type available');
  return task.id;
}

resolver.define('seedSamples', async () => {
  const json = { 'Content-Type': 'application/json', Accept: 'application/json' };
  const space = async (type) => {
    const res = await read(await api.asUser().requestConfluence(
      route`/wiki/api/v2/spaces?type=${type}&limit=1`), 'Space lookup failed');
    return res.results[0];
  };
  const target = (await space('global')) || (await space('personal'));
  if (!target) throw new Error('No Confluence space to write to');

  let created = 0;
  await Promise.all(SAMPLES.map(async ([title, labels, body]) => {
    try {
      const page = await read(await api.asUser().requestConfluence(route`/wiki/api/v2/pages`, {
        method: 'POST', headers: json,
        body: JSON.stringify({ spaceId: target.id, status: 'current', title,
          body: { representation: 'storage', value: body } }),
      }), 'Page creation failed');
      await api.asUser().requestConfluence(route`/wiki/rest/api/content/${page.id}/label`, {
        method: 'POST', headers: json,
        body: JSON.stringify(labels.map((name) => ({ prefix: 'global', name }))),
      });
      created += 1;
    } catch (e) {
      console.error('Sample page skipped', title, e.message);
    }
  }));
  return created;
});

resolver.define('getCriteria', async ({ context }) => {
  const key = context.extension.project.key;
  const tasks = await openTasks(` AND project = "${key}"`);
  return evaluate(await evidencePages(), tasks);
});

resolver.define('createTask', async ({ payload, context }) => {
  const c = criteria.find((item) => item.id === payload.id);
  if (!c) throw new Error('Unknown criterion');
  const key = context.extension.project.key;
  const existing = (await openTasks(` AND project = "${key}"`)).find((t) => t.fields.labels.includes(c.label));
  if (existing) return existing.key;

  const text = `Add approved evidence pages in Confluence with the labels ${c.label}, ${YEAR} and approved. ${c.need} are required.`;
  const res = await api.asUser().requestJira(route`/rest/api/3/issue`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fields: {
        project: { key },
        issuetype: { id: await pickIssueType(key) },
        summary: `Collect evidence: ${c.name}`,
        labels: ['proofready', c.label],
        description: { type: 'doc', version: 1,
          content: [{ type: 'paragraph', content: [{ type: 'text', text }] }] },
      },
    }),
  });
  return (await read(res, 'Task creation failed')).key;
});

// Called by the Rovo agent
export const readiness = async (payload) => {
  const list = evaluate(await evidencePages(), await openTasks());
  const have = list.reduce((s, c) => s + c.have, 0);
  const need = list.reduce((s, c) => s + c.need, 0);
  const focus = (payload && payload.criterion ? payload.criterion : '').toLowerCase();
  return {
    overallReadinessPercent: Math.round((have / need) * 100),
    evidenceStillNeeded: need - have,
    criteria: list
      .filter((c) => !focus || c.name.toLowerCase().includes(focus))
      .map((c) => ({
        name: c.name,
        percent: Math.round((c.have / c.need) * 100),
        pages: c.pages.map((p) => `${p.title} (${p.state})`),
        openJiraTask: c.task,
      })),
  };
};

export const handler = resolver.getDefinitions();
