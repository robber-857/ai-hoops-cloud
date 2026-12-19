import type { CampLesson, ExerciseActivities } from "../src/services/campLessons";
import type { CampPlan } from "../src/services/campPlans";
import { apiResponse, assertNoHorizontalOverflow, expect, login, section, sydneyDates, test } from "./support";

test("timed plan carries active seconds and matched exercise standards into the session", async ({ page, seed }) => {
  const path = `/coach/classes/${seed.class.public_id}`;
  const title = `Timed intervals ${seed.namespace}`;
  const drills = [
    { name: "burpee", code: "burpees", sets: 3, reps: null, min: 0, sec: 60, total: 3 },
    { name: "Squat-Jump", code: "squat_jumps", sets: 2, reps: 10, min: 1, sec: 15, total: 2.5 },
    { name: "Jumping-Box", code: "box_jumps", sets: 3, reps: null, min: 0, sec: 20, total: 1 },
    { name: "Dumbbell Turkish get-up", code: "dumbbells", sets: 2, reps: null, min: 0, sec: 45, total: 1.5, shared: true },
  ];
  await login(page, seed.accounts.coach, "/coach/plans");
  await expect(page.getByRole("combobox", { name: "Class", exact: true })).toHaveValue(seed.class.public_id);
  const form = page.locator("#plan-editor");
  await form.getByLabel("Plan title", { exact: true }).fill(title);
  await form.getByLabel("Planned date", { exact: true }).fill(sydneyDates().today);
  for (const [index, drill] of drills.entries()) {
    if (index) await form.getByRole("button", { name: "Add activity", exact: true }).click();
    const row = form.getByRole("listitem").nth(index);
    const number = (name: string) => row.getByRole("spinbutton", { name, exact: true });
    await row.getByLabel("Activity name", { exact: true }).fill(drill.name);
    await number("Sets").fill(String(drill.sets));
    if (drill.reps) await number("Repetitions").fill(String(drill.reps));
    if (drill.min) await number("Minutes").fill(String(drill.min));
    await number("Seconds").fill(String(drill.sec));
    const hint = drill.shared ? "Using a saved approximate match" : "Energy match";
    await expect(row.getByText(hint, { exact: true })).toBeVisible();
  }
  await expect(form.getByText("3 min total active time", { exact: true })).toBeVisible();
  await assertNoHorizontalOverflow(page);
  const saving = page.waitForResponse(r => apiResponse(r, `${path}/plans`, "POST"));
  await form.getByRole("button", { name: "Save draft", exact: true }).click();
  const saved = await saving;
  expect(saved.ok()).toBe(true);
  const draft = await saved.json() as CampPlan;
  const prescription = drills.map(d => ({
    name: d.name, sets: d.sets, reps: d.reps, seconds_per_set: d.min * 60 + d.sec, duration_minutes: d.total,
  }));
  expect(saved.request().postDataJSON().items).toMatchObject(prescription);
  expect(draft.items).toMatchObject(prescription);
  const card = page.getByRole("article").filter({ has: page.getByRole("heading", { name: title, exact: true }) });
  await expect(card).toContainText("1 min per set");
  await expect(card).toContainText("2 min 30 sec total");
  const publishing = page.waitForResponse(r => apiResponse(r, `${path}/plans/${draft.public_id}/publish`, "POST"));
  page.once("dialog", dialog => dialog.accept());
  await card.getByRole("button", { name: "Publish plan", exact: true }).click();
  const published = await publishing;
  expect(published.ok()).toBe(true);
  expect((await published.json() as CampPlan).items).toMatchObject(prescription);
  await card.getByRole("link", { name: "Record actual lesson", exact: true }).click();
  await expect(page.getByRole("combobox", { name: "Published plan", exact: true })).toHaveValue(draft.public_id);

  const creating = page.waitForResponse(r => apiResponse(r, `${path}/lessons`, "POST"));
  const catalog = page.waitForResponse(r => apiResponse(r, "/exercise-activities"));
  await page.getByRole("button", { name: "Start session", exact: true }).click();
  const created = await creating;
  expect(created.ok()).toBe(true);
  const lesson = await created.json() as CampLesson;
  expect(lesson.source_plan.items).toMatchObject(prescription);
  const standards = (await (await catalog).json() as ExerciseActivities).items;
  const editor = section(page, "Today’s training");
  for (const [index, drill] of drills.entries()) {
    const intensity = standards.find(activity => activity.code === drill.code)?.default_intensity;
    expect(intensity).toMatch(/^(low|moderate|high)$/);
    expect(lesson.items[index]).toMatchObject({
      name: drill.name, activity_code: drill.code, match_type: drill.shared ? "web" : "local", intensity,
    });
    expect(Number(lesson.items[index].actual_minutes)).toBe(drill.total);
    const minutes = Math.floor(drill.total);
    const seconds = Math.round((drill.total - minutes) * 60);
    await expect(editor.getByLabel("Actual minutes", { exact: true }).nth(index)).toHaveValue(String(minutes));
    await expect(editor.getByLabel("Actual seconds", { exact: true }).nth(index)).toHaveValue(seconds ? String(seconds) : "");
    await editor.getByText("Activity notes & energy estimate (optional)", { exact: true }).nth(index).click();
    await expect(editor.getByRole("combobox", { name: `Activity standard for activity ${index + 1}` })).toHaveValue(drill.code);
    await expect(editor.getByRole("combobox", { name: `Intensity for activity ${index + 1}` })).toHaveValue(intensity!);
  }
  // Leave the session unpublished so the independent daily report scenario stays isolated.
  expect(lesson.participants.every(person => person.status === "unconfirmed")).toBe(true);
});
