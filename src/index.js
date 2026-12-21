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
  const cql = `type = page AND label in (${criteria.map((c) => `"${c.label}"`).concat('"pr-master"').join(',')})`;
  const found = new Map();
  let start = 0;
  for (let round = 0; round < 20; round += 1) {
    const res = await api.asUser().requestConfluence(
      route`/wiki/rest/api/content/search?cql=${cql}&expand=metadata.labels,body.storage&limit=50&start=${start}`);
    const data = await read(res, 'Confluence search failed');
    const before = found.size;
    data.results.forEach((p) => found.set(p.id, p));
    // stop when there is no next page, or when a round added nothing new
    if (!data._links || !data._links.next || found.size === before) break;
    start += data.results.length;
  }
  return [...found.values()];
}

const DATE = /\b\d{1,2}[\/\-.]\d{1,2}[\/\-.]\d{2,4}\b|\b\d{1,2}\s+[A-Za-z]{3,9}\s+20\d\d\b|\b[A-Za-z]{3,9}\s+\d{1,2},?\s+20\d\d\b/;

const figure = (text, re) => {
  const m = text.match(re);
  return m ? Number(m[1].replace(/,/g, '')) : null;
};

// Reads "Total students: N" and "Total faculty: N" from page content.
function figures(html) {
  const text = html.replace(/<[^>]+>/g, ' ');
  return {
    students: figure(text, /total students\s*:?\s*(\d[\d,]*)/i),
    faculty: figure(text, /total faculty\s*:?\s*(\d[\d,]*)/i),
  };
}

function masterFrom(results) {
  const page = results.find((r) => r.metadata.labels.results.some((l) => l.name === 'pr-master'));
  if (!page) return null;
  return { ...figures(page.body && page.body.storage ? page.body.storage.value : ''),
    title: page.title, url: `/wiki${page._links.webui}` };
}

// Returns a short reason if the page is not usable as evidence, or '' if it is fine.
function qualityProblem(html, master) {
  const text = html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  if (text.split(' ').filter(Boolean).length < 40) return 'Incomplete: too short to be evidence';
  if (!DATE.test(text)) return 'Incomplete: no date found';
  if (!/(signature|signed by|approved by)/i.test(text)) return 'Incomplete: no signature or approval line';
  const f = figures(html);
  if (master && f.students !== null && master.students !== null && f.students !== master.students) {
    return `Mismatch: students ${f.students} (master data says ${master.students})`;
  }
  if (master && f.faculty !== null && master.faculty !== null && f.faculty !== master.faculty) {
    return `Mismatch: faculty ${f.faculty} (master data says ${master.faculty})`;
  }
  return '';
}

function evaluate(results, tasks, master) {
  return criteria.map((c) => {
    const pages = results
      .map((p) => ({ p, labels: p.metadata.labels.results.map((l) => l.name) }))
      .filter(({ labels }) => labels.includes(c.label))
      .map(({ p, labels }) => ({
        title: p.title,
        url: `/wiki${p._links.webui}`,
        state: !labels.includes(YEAR) ? 'Old or no year'
          : !labels.includes('approved') ? 'Needs approval'
          : qualityProblem(p.body && p.body.storage ? p.body.storage.value : '', master) || 'Counted',
      }));
    const have = Math.min(pages.filter((p) => p.state === 'Counted').length, c.need);
    const task = tasks.find((t) => t.fields.labels.includes(c.label));
    return { id: c.id, name: c.name, need: c.need, have, pages, task: task ? task.key : null };
  });
}

const COLLEGE = 'Meridian Institute of Technology and Management, Thane';
const NOTE = '<p><em>Sample data created for the ProofReady demonstration. This is not an actual institutional record.</em></p>';
const head = (ref, title, year = '2026-27') => `<h2>${COLLEGE}</h2><p>Document ref: ${ref}. ${title}. Academic year ${year}.</p>${NOTE}`;
const signed = '<p>Approved by: Principal. Signature: on file with the Criterion Coordinator.</p>';

const SAMPLES = [
  ['Institutional master data 2026-27', ['pr-master', YEAR],
    `${head('MITM/MASTER/01', 'Institutional master data')}<p>Official figures to be used in every criterion.</p><p>Total students: 1240</p><p>Total faculty: 84</p><p>Valid from 1 July 2026.</p>`],
  ['Syllabus revision minutes 2026-27', ['pr-c1', YEAR, 'approved'],
    `${head('MITM/C1/BOS/07', 'Minutes of the Board of Studies, Department of Computer Engineering')}<p>Meeting held on 14 July 2026. Members present: 9 of 11, including two industry experts and one university nominee.</p><p>Resolutions: (1) An elective on Generative AI is introduced in semester VII. (2) Data Structures laboratory hours increase from 2 to 4 per week. (3) A mini-project becomes mandatory in semester V.</p>${signed}`],
  ['Curriculum feedback summary 2026-27', ['pr-c1', YEAR, 'approved'],
    `${head('MITM/C1/FB/03', 'Curriculum feedback summary')}<p>Feedback was collected between 1 and 20 June 2026 from 412 students, 38 alumni and 21 employers. Average rating: 4.2 out of 5 from students and 4.0 out of 5 from employers.</p><p>Top requests: more hands-on cloud laboratories and communication skills workshops. Both were added to the 2026-27 action plan.</p><p>Total faculty: 84</p>${signed}`],
  ['Result analysis 2026-27', ['pr-c2', YEAR, 'approved'],
    `${head('MITM/C2/RES/12', 'Semester VI result analysis')}<p>Results were declared on 28 June 2026. Overall pass percentage: 87.4%. Distinction: 31%. First class: 44%.</p><p>Total students: 1240</p><p>Subjects with a pass percentage below 70% were referred to the department academic committee for remedial classes.</p>${signed}`],
  ['Result analysis 2024-25', ['pr-c2', 'ay-2024-25', 'approved'],
    `${head('MITM/C2/RES/04', 'Semester VI result analysis', '2024-25')}<p>Results were declared on 30 June 2025. Overall pass percentage: 84.9%. Distinction: 27%. First class: 46%.</p><p>Subjects with a pass percentage below 70% were referred to the department academic committee for remedial classes.</p>${signed}`],
  ['Research paper index list', ['pr-c3', YEAR],
    `${head('MITM/C3/RES/05', 'Research publications index')}<p>Compiled on 30 July 2026 by the Research Cell. Journal papers: 14 (Scopus 6, Web of Science 3, UGC-CARE 5). Conference papers: 22. Patents filed: 2.</p><p>Every entry lists the author, journal, ISSN and indexing proof.</p>${signed}`],
  ['Laboratory audit report 2026-27', ['pr-c4', YEAR, 'approved'],
    `${head('MITM/C4/LAB/02', 'Laboratory equipment audit')}<p>Audit conducted from 5 to 7 August 2026 across 14 laboratories. Of 420 equipment items, 412 were verified working and 8 are under repair. Annual maintenance contracts are valid for 11 laboratories.</p><p>Prepared by: Laboratory Audit Committee.</p>`],
  ['Library resources audit 2026-27', ['pr-c4', YEAR, 'approved'],
    `${head('MITM/C4/LIB/01', 'Library resources audit')}<p>Stock verification completed on 22 July 2026. Titles: 18,450. Volumes: 41,200. E-journal subscriptions: IEEE and Springer, with DELNET membership renewed for 2026-27.</p><p>Fifty-two titles were added this year from the faculty recommendation list.</p>${signed}`],
  ['Placement and higher studies record', ['pr-c5', YEAR, 'approved'],
    `${head('MITM/C5/PLC/09', 'Placement and higher studies record')}<p>Batch 2025-26 summary, compiled on 31 July 2026. Eligible students: 612. Placed: 548 (89.5%). Median package: 5.2 LPA. Highest package: 24 LPA. Higher studies: 47 students.</p><p>Total students: 1186</p>${signed}`],
  ['Scholarship distribution list', ['pr-c5', YEAR],
    `${head('MITM/C5/SCH/02', 'Scholarship distribution list')}<p>Scholarships disbursed by 10 August 2026: 186 students in total. Categories: EBC 98, minority 41, SC/ST 47. Total amount: 71.4 lakh rupees.</p>${signed}`],
  ['Green campus audit 2026-27', ['pr-c7', YEAR, 'approved'],
    '<p>Green audit 2026-27: summary pending from the Environment Cell.</p>'],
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
  const results = await evidencePages();
  const master = masterFrom(results);
  const list = evaluate(results, tasks, master);
  const mismatches = list.reduce((n, c) => n + c.pages.filter((p) => p.state.startsWith('Mismatch')).length, 0);
  return { criteria: list, mismatches,
    master: master ? { students: master.students, faculty: master.faculty } : null };
});

async function ensureTask(c, key) {
  const existing = (await openTasks(` AND project = "${key}"`)).find((t) => t.fields.labels.includes(c.label));
  if (existing) return { key: existing.key, created: false };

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
  return { key: (await read(res, 'Task creation failed')).key, created: true };
}

resolver.define('createTask', async ({ payload, context }) => {
  const c = criteria.find((item) => item.id === payload.id);
  if (!c) throw new Error('Unknown criterion');
  return (await ensureTask(c, context.extension.project.key)).key;
});

function findCriterion(input) {
  const q = String(input || '').trim().toLowerCase();
  if (!q) return undefined;
  const n = Number(q.replace(/^(criterion|c)\s*/, ''));
  return criteria.find((c) => c.id === n) || criteria.find((c) => c.name.toLowerCase().includes(q));
}

async function defaultProject() {
  const res = await api.asUser().requestJira(route`/rest/api/3/project/search?maxResults=1&orderBy=key`);
  const data = await read(res, 'Project lookup failed');
  return data.values[0] ? data.values[0].key : '';
}

// Called by the Rovo agent: creates (or finds) the evidence task for one criterion
export const createTaskAction = async (payload) => {
  const c = findCriterion(payload && payload.criterion);
  if (!c) return { error: 'No matching criterion. Use a number from 1 to 7 or part of the criterion name.' };
  const fromContext = payload && payload.context && payload.context.jira ? payload.context.jira.projectKey : '';
  let key = String((payload && payload.projectKey) || fromContext || '').trim().toUpperCase();
  if (key && !/^[A-Z][A-Z0-9_]{1,9}$/.test(key)) return { error: 'That does not look like a Jira project key.' };
  if (!key) key = await defaultProject();
  if (!key) return { error: 'No Jira project is available to create the task in.' };
  try {
    const r = await ensureTask(c, key);
    return { criterion: c.name, project: key, workItem: r.key, alreadyExisted: !r.created };
  } catch (e) {
    return { error: `Could not create the task in project ${key}. Check the key and that you can create work items there.` };
  }
};

// Called by the Rovo agent
export const readiness = async (payload) => {
  const results = await evidencePages();
  const master = masterFrom(results);
  const list = evaluate(results, await openTasks(), master);
  const have = list.reduce((s, c) => s + c.have, 0);
  const need = list.reduce((s, c) => s + c.need, 0);
  const focus = (payload && payload.criterion ? payload.criterion : '').toLowerCase();
  return {
    overallReadinessPercent: Math.round((have / need) * 100),
    evidenceStillNeeded: need - have,
    masterData: master ? { students: master.students, faculty: master.faculty }
      : 'No master data page found (label pr-master)',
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
