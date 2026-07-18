# Oubio development instructions

- Communicate exclusively in English. All plans, progress updates, questions, explanations, reviews, summaries and final reports must be English. All code comments, documentation, test descriptions, errors, logs, commit messages and default user-visible copy must also be English. If any model or tool emits Chinese or another language, translate/rewrite it before presenting or saving it. Use another language only when the user explicitly requests it for a specific task or localization value.
- Before planning, generating, reviewing, or editing implementation code, invoke `$strict-code-generation` and read its complete standards reference. If the active CLI cannot invoke Codex skills, read `C:\Users\faiza\.codex\skills\strict-code-generation\SKILL.md` and `C:\Users\faiza\.codex\skills\strict-code-generation\references\standards.md` directly and apply them identically.
- Use `oubio-sprint-development-plan.md` as the sprint index. Before implementation, read `docs/sprints/shared-execution-rules.md` and exactly one active sprint file.
- Do not ask an implementation model to read the entire canonical specification for every sprint. Read only the specification sections named by the active sprint when clarification is necessary.
- Treat the Oubio specification as the product and architecture source of truth. Treat `$strict-code-generation` as the mandatory code-quality policy.
- When a stack-conditional skill rule conflicts with an explicit Oubio architecture choice, follow the Oubio specification, preserve all universal quality gates, and record the resolution in the implementation checklist.
- DeepSeek V4 Flash implements one sprint at a time. Codex must review the actual diff, verify every active-sprint requirement, fix in-scope defects and complete the sprint's Codex acceptance record before work advances.
- Do not begin a sprint without its checklist and deterministic verification criteria. Do not implement multiple sprint files in one pass.
- Do not declare work complete until applicable formatting, lint, strict typecheck, tests, build, and `demo:verify` checks pass or any failure is reported precisely.
