# Supa Pro — доска заявок

- **Reference:** selected desktop “02-Доска.png”, the second image of the three variants; original `exec-2be28565-2363-4a04-b976-f8f1cf09cb18.png` (1487 × 1058).
- **Implementation evidence:** browser captures in this chat (“Сверяю внешний вид с макетом” and “Проверяю компактный вид доски”). Desktop content screenshot 1270 × 714; mobile override 390 × 844, 380 CSS pixels available after the scrollbar. The desktop comparison used the narrower content viewport to judge layout and proportions, not a pixel match. Both are Graphite with six example leads; no production data was used.

## Comparison

- **Full view:** three aligned stages, search above, create button right and counts in column headings match the target structure. “В работе”, “Боты” and “Завершённые” are directly exposed as view controls.
- **Focused card:** native Supa Pro font and existing icons maintain title/metadata hierarchy; time is in Moscow time, recipient and assignee are distinct. Neutral Graphite surfaces, blue interaction border and violet bot label remain legible. No reference artwork or logo is in the content area. Example data and incidental wording differ; production uses the actual company, channel and status.
- **P2 fixed:** the first browser capture showed duplicate timestamps and long vertical stacks. The second capture uses one timestamp, collapsible message previews and an inline follow-up line; cards are about 95 pixels shorter at the observed desktop width. The visible move control is retained deliberately for touch and keyboard use.
- **Interaction:** mobile width equalled document width; the bots filter reduced the six-card fixture to one. A mouse drag in the browser sent the fixture card to another column; on rejection it returned to its original column with an error. Successful persistence and stale-write handling are covered by unit tests, not by moving real leads.

final result: passed
