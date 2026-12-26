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
- 2026-12-09 · 视觉方向定为「果皮黄·墨字工坊」：#ffd43b 地面 + #201600 墨字 + 几何果皮弯月签名形（logo/列表符号/侧栏海报）；弃暗底因四个竞品全为暗色包装站，弃居中标题压卡因读作模板。 — why: 工具站首屏须品牌化且不同于竞品（P1/P3）；owner 2026-10-20 反对浅底弱点缀。 (from run_3db42de3-e2d-design)

## Open issues
- 2026-12-11 · record_fix only accepts the A1–A30 advice ids; post-launch numbered findings (B1…) cannot be recorded there — verify each on the deployed dev Worker and document the evidence in finish's summary instead. — why: run_4bd3dd05: 8 record_fix calls (B1/B2/B4/B5/B7/B8, pricing anchors, contact text) were all rejected as invalid item ids even though the fixes were built, deployed and verified. (from run_4bd3dd05-4e8)

## Lessons
- 2026-12-25 · Privacy policy already exists at /privacy/ (content/privacy.json, PrivacyPage) — never add_page another privacy policy page or target /privacy-policy/; it duplicates and add_page brief will refuse. — why: The 12-25 add_page run stopped twice because the brief was a duplicate of the existing /privacy/ page; the goal was already satisfied. (from dijiang:turn_a6b5e242c8f64bb5a579)
- 2026-12-11 · post-launch repair findings (B1… numbered items) cannot be recorded with record_fix (it only accepts A1–A30 advice ids); verify each on the dev Worker and put the evidence in finish's summary instead. — why: run_4bd3dd05: 8 record_fix calls for numbered findings were all rejected as invalid item ids even though the fixes were built and verified. (from run_66fc7cfa-a9b)
- 2026-12-09 · 首页首屏草稿里不要出现外部 https 直链（如 deepmind.google），render_draft 会以 design_comp_external_url 拒绝；来源署名写成不带链接的文字，外链留给构建阶段的冻结文案。 — why: t2 首次渲染即被拒。 (from run_3db42de3-e2d-design)
- 2026-12-09 · components 控件规范校验项只在文档 prose（英文小节，含 primary button/secondary button/text input/upload area 等字样）里才通过；顶层 components 字段或 design_system.components 都不算。 — why: 本站 t1 花了 3 次 check 才定位：validator 对象/字段名不识别，只读 prose。 (from run_3db42de3-e2d-design)
