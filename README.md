ProofReady

Know if your college is ready for an accreditation visit, before the peer team arrives.

ProofReady is an Atlassian Forge app for Jira and Confluence, built for Codegeist 2026. It turns scattered accreditation evidence (NAAC, NBA, ABET style) into a live readiness dashboard, checks that each evidence page is actually usable, creates Jira tasks for gaps, and includes a Rovo agent that answers "Are we ready for the visit?"

What it does
Readiness dashboard (Jira project page): seven criteria shown as animated tiles with a readiness percentage.
Evidence quality check: a Confluence page counts only if it has the right labels, is long enough, contains a date, and has a signature or approval line. Pages that fail show the reason.
Cross-criteria numbers check: a page labelled pr-master holds the official headcounts. Evidence pages that quote different student or faculty numbers are flagged as a mismatch.
Evidence drill-down: click a tile to see every evidence page and why it counts or not.
One-click Jira task: create a "Collect evidence" task for a gap. Duplicates are avoided.
Rovo agent (ProofReady Assistant): answers with the overall percentage, weakest criteria and open tasks, and can create the Jira task for a gap when you ask (for example "Create a task for the Governance criterion"). It never creates a duplicate.
First-run sample data: a button creates sample evidence pages so a new site can try the app immediately.
How evidence is matched

ProofReady reads Confluence pages by label.

Label	Meaning
pr-c1 to pr-c7	The criterion the page belongs to
ay-2026-27	The academic year (pages from other years do not count)
approved	The page has been approved
pr-master	The master data page. It should contain the lines Total students: N and Total faculty: N

Each criterion currently needs 2 valid evidence pages.

For judges: install and test

Installation link: https://developer.atlassian.com/console/install/913a7991-a0eb-439a-95d5-c999e93b6e3e?signature=AYABeAkpTknKw%2B%2BdVYtdyL8syY8AAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucB3bNq%2FZ4uOSjgnBT7nraMxAAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDJKpCtnOWuu49Zr1ogIBEIA7ZHuPwjLm%2BqP9V8R7fev0ilYiZLtxKIjtzskC5UCaDQN6znEbzLsxejL53qwaGI4AaziYXfXYky7E6AcAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgEsKzkrOGk6DvUKLjzDjR4YAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMxPPDUULm%2BSw9AsdxAgEQgDu5FtDbW%2BSnSLcpsIWk0B%2BACms4RgFSwPN9vtvnt7%2FbZF4kklAFpJOdB2g%2F%2BQYDZEs%2BdHxueVBhmHsz%2BAAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAYL7PqnGKuArS8iIcuS%2FuycAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAw6BcCl1557ji7xnbECARCAOzowPlf5eX9FsgJkRFYbhAmxSK87aGkKzJCrUL%2FL%2F3s0WE2Q%2FaZFM3lhCm7YlblR8dUo5lwlPq9i5rvFAgAAAAAMAAAQAAAAAAAAAAAAAAAAAJUqFwr%2F4DMX3HjuZjxAdNf%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADI1hEJ5AZQtI26jL6QoYaSffWfil3ecQSOvtnwpAi8PSJ3WSszsYaRASwh1Gm2qEcTgGFD0lbnyYBKauV5ViCsTMZM%3D&product=jira&product=confluence


Requirements: a site with Jira and Confluence. The Rovo agent also needs a site with Rovo enabled; the dashboard works without it.

Open the installation link and install the app on your site. If it asks for the Atlassian app, install it on Jira, then install it on Confluence as well.
Open any Jira project and choose ProofReady from the project navigation. Click Allow access if asked.
On the first-run screen click Load sample evidence. This creates 11 sample pages in a Confluence space you can edit. They can take about a minute to appear in search. Press Refresh.
You should see about 29% overall. Click Infrastructure and resources: one page shows "Incomplete: no signature or approval line". Click Student support and progression: Placement and higher studies record shows a mismatch (1186 students, master data says 1240), and the banner at the top says one page disagrees.
Click Create Jira task to create a task for a gap.
In Confluence, add the approved label to Research paper index list, return to ProofReady and press Refresh. The tile improves.
Click Ask Rovo (or open Rovo chat and choose ProofReady Assistant) and ask "Are we ready for the visit?"
Known limitations

ProofReady is a working prototype, not yet a full accreditation system.

The seven criteria and the requirement of 2 evidence pages per criterion are fixed. Real frameworks have many more indicators.
It reads up to about 1,000 labelled Confluence pages, and reads page text only (not PDF attachments).
The quality check is heuristic: it looks for a date and an approval or signature line in the text. It cannot verify a real signature or stamp.
The academic year (2026-27) is fixed.
The interface is designed for desktop widths and was tested in Chromium.
Built with

Atlassian Forge (Custom UI with React), Jira and Confluence REST APIs, Rovo agent and action modules. Everything runs on Atlassian. No external servers, no data leaves your site, and all reads and writes use the signed-in user's permissions.

Forge modules
jira:projectPage (Custom UI dashboard)
rovo:agent and two action modules (readiness check, create evidence task)
function (resolver and Rovo action)
Roadmap
Editable criteria and required counts per criterion
More figures in the consistency check (for example intake and pass percentages)
Evidence tied to departments, so records stay when staff leave
Run locally
npm install
cd static/hello-world && npm install && npm run build && cd ../..
forge deploy -e development
forge install

Built by Samaa Shaikh.