// Creates or refreshes sample evidence pages in Confluence with the labels ProofReady reads.
const { SITE, EMAIL, TOKEN } = process.env;
if (!SITE || !EMAIL || !TOKEN) {
  console.log('Set SITE, EMAIL and TOKEN first.');
  process.exit(1);
}
const base = `https://${SITE.replace(/^https?:\/\//, '').replace(/\/$/, '')}`;
const headers = {
  Authorization: 'Basic ' + Buffer.from(`${EMAIL}:${TOKEN}`).toString('base64'),
  'Content-Type': 'application/json',
  Accept: 'application/json',
};

async function call(path, options = {}) {
  const res = await fetch(base + path, { headers, ...options });
  const text = await res.text();
  if (!res.ok) throw new Error(`${res.status} ${path} ${text.slice(0, 200)}`);
  return text ? JSON.parse(text) : {};
}

const Y = 'ay-2026-27';
const full = (topic) => `<p>This record documents ${topic} for the academic year 2026-27. It was prepared by the department coordinator and reviewed in the internal quality assurance meeting. All figures were checked against the original registers before filing, and supporting documents are stored with the department office.</p><p>Date: 12 August 2026</p><p>Approved by: Dr. A. Sharma, Principal. Signature on file.</p>`;
const noSign = (topic) => `<p>This record documents ${topic} for the academic year 2026-27. It was prepared by the department coordinator and reviewed in the internal quality assurance meeting. All figures were checked against the original registers before filing, and supporting documents are stored with the department office.</p><p>Date: 12 August 2026</p>`;
const stub = '<p>Course syllabus for AY 2026-27</p>';

const pages = [
  ['Syllabus revision minutes 2026-27', ['pr-c1', Y, 'approved'], full('the syllabus revision meetings')],
  ['Curriculum feedback summary 2026-27', ['pr-c1', Y, 'approved'], full('student and employer curriculum feedback')],
  ['Result analysis 2026-27', ['pr-c2', Y, 'approved'], full('semester result analysis')],
  ['Result analysis 2024-25', ['pr-c2', 'ay-2024-25', 'approved'], full('semester result analysis')],
  ['Research paper index list', ['pr-c3', Y], full('indexed research publications')],
  ['Laboratory audit report 2026-27', ['pr-c4', Y, 'approved'], noSign('the laboratory equipment audit')],
  ['Library resources audit 2026-27', ['pr-c4', Y, 'approved'], full('the library resources audit')],
  ['Placement and higher studies record', ['pr-c5', Y, 'approved'], full('placement and higher studies outcomes')],
  ['Scholarship distribution list', ['pr-c5', Y], full('scholarship distribution')],
  ['Green campus audit 2026-27', ['pr-c7', Y, 'approved'], stub],
];

const space = (await call('/wiki/api/v2/spaces?type=global&limit=1')).results[0];
if (!space) { console.log('No Confluence space found.'); process.exit(1); }
console.log(`Using space: ${space.name}`);

for (const [title, labels, body] of pages) {
  try {
    const found = (await call(`/wiki/api/v2/pages?title=${encodeURIComponent(title)}&space-id=${space.id}&limit=1`)).results[0];
    let id;
    if (found) {
      const current = await call(`/wiki/api/v2/pages/${found.id}`);
      await call(`/wiki/api/v2/pages/${found.id}`, {
        method: 'PUT',
        body: JSON.stringify({ id: found.id, status: 'current', title,
          body: { representation: 'storage', value: body },
          version: { number: current.version.number + 1 } }),
      });
      id = found.id;
    } else {
      id = (await call('/wiki/api/v2/pages', {
        method: 'POST',
        body: JSON.stringify({ spaceId: space.id, status: 'current', title,
          body: { representation: 'storage', value: body } }),
      })).id;
    }
    await call(`/wiki/rest/api/content/${id}/label`, {
      method: 'POST',
      body: JSON.stringify(labels.map((name) => ({ prefix: 'global', name }))),
    });
    console.log(`${found ? 'Updated' : 'Created'}: ${title}`);
  } catch (e) {
    console.log(`Failed: ${title} (${e.message})`);
  }
}
