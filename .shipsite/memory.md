# Site memory

<!-- site-memory/1 -->

What this site's agents (the engineer, its repairs, the designer and the maker) decided and learned, so a mistake fixed once stays fixed.
Every build, repair and design run reads it first. It is your file: edit, add or delete any line, and add sections of your own.
One line per entry: `- date · what — why: reason (from where)`.
An owner decision that relays your words reads `- date · intent — owner's words: "…" — examples, not rules: … — why: …`: your words kept verbatim, the intent in one sentence, and what you named only as an example.

## Owner decisions
_(none yet)_

## Never do
_(none yet)_

## Product decisions
- 2026-12-05 · Maker chose build: Ship and verify the two frontend fixes on a fresh preview revision. Add a secondary named example after Choose photo in the actual mounted single-photo editor, — why: On the current 390px preview, Choose photo and the batch editor are mounted, but the DOM has zero example controls. PRD T6/T10 and done criterion D15 already specify a credited one-click example, so this is a frontend omission. The batch ar (from run_82dbd280-a3d)
- 2026-12-04 · Maker chose build: Ship a one-click, named, credited real-photo example in the mounted single-photo editor, next to and secondary to Choose photo, without hiding or replacing ordi — why: The approved PRD already requires the runnable example (T6/T10, D15). A fresh 390px preview of the still-reported ver_5827bb87-35b has zero example/credit nodes and a mounted batch editor. Earlier decisions requested an example, but the rec (from run_ffd734ca-cd4)
- 2026-12-04 · Maker chose build: Start by tracing the earlier example patch from source to the actual home route and deployed assets: if it already exists off-route or in an unpublished revisio — why: The current preview returns 200 and the existing single-photo editor and batch entry are mounted, but the live DOM has zero example or credit elements, and none of the loaded JavaScript chunks contains the example selector or the previously (from run_6fff80d1-7c1)
- 2026-12-04 · Maker chose build: Put a descriptively named example control beside (after) Choose photo, with data-shipsite-example and nearby visible data-shipsite-example-credit. Use a locally — why: The approved PRD (T6/T10) and D15 already require a real, credited, runnable example. On the current 390px preview, Choose photo is visible, the batch link and editor are mounted, and the DOM has zero [data-shipsite-example] controls. The l (from run_5827bb87-35b-infra-qa)
- 2026-12-04 · Maker chose build: Use the existing mounted batch component. Add a clear visible visitor entry to #batch-repair including from the single-photo result without interrupting free do — why: Fresh preview contains #batch-repair[data-capability=batch-photo] and the deployed bundle contains the batch result/export implementation, consistent with the current WebKit control trace. The missing-surface report cites the previous build (from run_145fbd5d-ff5-infra-qa)
- 2026-12-04 · Maker chose build: Mount the real batch editor on / at a stable #batch-repair anchor with data-capability="batch-photo". Follow tool-specs.json exactly for the visitor-visible mul — why: The approved PRD, frozen tool specs, and monetization contract already require local batch repair, licensed runnable examples, and a server-gated ZIP. QA reproduced an absent batch surface and absent examples in the built home page; the pri (from run_85ff988a-ab4-infra-qa)

## Open issues
- 2026-12-05 · QA keeps finding: route-1:jtbd-e2e-failed:mask-and-export,batch-repair-and-export:batch-photo:sample:entitled-zip:acceptance_failed:batch-photo:entitled-zip: 0 elements match "[data-batch-result]" (expected 2-2); the sit — why: it blocked 5 QA rounds; fix its cause, and check an earlier fix did not bring it back [seen 5×] (from run_82dbd280-a3d)
- 2026-12-05 · QA keeps finding [tool.single-photo.example]: qa-agent:/: [launch tool] [done D15] There is no real photo example visitors can load into the editor. The plan’s sample runs only when the harness supplies its file; the liv — why: it blocked 6 QA rounds; fix its cause, and check an earlier fix did not bring it back [seen 6×] (from run_82dbd280-a3d)
- 2026-12-05 · QA keeps finding: real-use-control:batch-photo:toggle-3: clicking it left it true (the page answered 0 s after the change), in WebKit — why: it blocked 4 QA rounds; fix its cause, and check an earlier fix did not bring it back [seen 4×] (from run_82dbd280-a3d)
- 2026-12-04 · QA keeps finding [tool.batch-photo.missing-surface]: qa-agent:/: [launch tool] [done D02] The promised batch repair tool is not rendered on the home page, so the entitled ZIP sample cannot select photos or reach repair a — why: it blocked 2 QA rounds; fix its cause, and check an earlier fix did not bring it back [seen 2×] (from run_145fbd5d-ff5-infra-qa)

## Lessons
- 2026-12-04 · Export HEAPU8 explicitly in the pinned Telea Emscripten build. — why: The JS and WASM both returned HTTP 200 without the export, but the worker could not copy pixels; rebuilding with the export restored full-size PNG repair in Chromium at desktop and phone widths. (from run_85ff988a-ab4)
