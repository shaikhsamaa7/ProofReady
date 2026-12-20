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

const YEAR = 'ay-2026-27';
const COLLEGE = 'Meridian Institute of Technology and Management, Thane';
const NOTE = '<p><em>Sample data created for the ProofReady demonstration. This is not an actual institutional record.</em></p>';
const head = (ref, title, year = '2026-27') => `<h2>${COLLEGE}</h2><p>Document ref: ${ref}. ${title}. Academic year ${year}.</p>${NOTE}`;
const signed = '<p>Approved by: Principal. Signature: on file with the Criterion Coordinator.</p>';

const pages = [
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

const space = (await call('/wiki/api/v2/spaces?type=global&limit=1')).results[0]
  || (await call('/wiki/api/v2/spaces?type=personal&limit=1')).results[0];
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
