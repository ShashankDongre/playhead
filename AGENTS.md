# PLAYHEAD working instructions

## Start each session

1. Read this file and README. Inspect `git status`, branch, remotes, and exact HEAD.
2. Read the two linked Notion pages if the task changes scope or status. Do not
   reconstruct current Git state from conversation memory.
3. State the requested slice, deliverable, non-goals, and verification before edits.
   A clear implementation request is authority within its bounds, not permission
   to deploy, merge, change billing, or broaden provider scopes.
4. Preserve unrelated changes. Work on a feature branch; no force-push or automatic
   merge. Ask before destructive operations or privilege expansion.

## Keep the product small

- G0 is scaffolding only. P0 is fixtures only. No live provider data until its
  policy, credential, retention, and privacy contracts are reviewed.
- Prefer a modular monolith. Do not add a service, ORM, queue, analytics SDK,
  agent runtime, or second provider speculatively.
- Reuse GOLEM/Mentor Forge principles, not their code, tenant model, runtime,
  branch names, or governance machinery.
- Separate proposals, implementation, verified results, and human admission.
- No extra Notion pages/databases without a demonstrated need and user agreement.

## Security and evidence

- Credentials, provider payloads, private imports, and personal notes stay out of
  Git, screenshots, traces, and CI logs. Never place secrets in `NEXT_PUBLIC_*`.
- Future connectors/persistence are server-only. Browser consumers receive
  explicit allowlisted projections; no object-spreading raw private records.
- Unknown authorization fails closed. Public visibility is off by default.
- Missing history is unknown, not zero. Observation time differs from event time.
- Never treat a user export or alternative provider as a policy bypass.
- Engineering logs are append-only by convention; personal data must remain
  correctable/deletable. Do not preserve deleted personal data in evidence bundles.

## Verification and handoff

- Run focused tests, then `npm run verify`; do not disable checks to get green CI.
- Keep dependencies exactly pinned with the lockfile. Review dependency changes.
- Test failure cases, not just happy paths. State checker limitations plainly.
- Record tested commit SHA, changed paths, commands, results, and unresolved gaps
  in the PR. CI green does not prove security or product correctness.
- Append the next PH-LOG entry; never silently rewrite a historical entry. Update
  only the relevant checklist items. Do not mark proposed work as completed.
- End with exact branch/commit/PR and one next slice; distinguish local checks,
  remote CI, review, merge, and deployment.
