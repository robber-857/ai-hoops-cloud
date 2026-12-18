import type { Page } from "@playwright/test";
import { getAllTemplates, type ActionTemplate } from "../src/config/templates";
import { calculateTrainingTemplateContentHash, getLocalTemplateVersion } from "../src/lib/trainingTemplateCatalog";
import { assertNoHorizontalOverflow, expect, test } from "./support";

const scenarios = [
  { mode: "training", first: "High Knees", second: "Forearm Plank", menu: ["Wall Sit"] },
  { mode: "shooting", first: "Front Form Shot", second: "Side Form Shot", menu: ["Front Form Shot"] },
  {
    mode: "dribbling", first: "Front Narrow Crossover", second: "Front Hip-High Dribble",
    menu: ["Front One-Hand V Dribble", "Side Narrow Crossover", "Side One-Hand Dribble"],
  },
] as const;

test.beforeEach(async ({ page }) => {
  // Isolate picker gestures from authentication, catalog publishing and video storage.
  await page.route("**/api/v1/auth/me", route => route.fulfill({
    json: { public_id: "picker-user", role: "student", username: "Player" },
  }));
  await page.route("**/api/v1/me/profile", route => route.fulfill({ json: { preferred_language: "en" } }));
});

async function openPicker(page: Page, mode: ActionTemplate["mode"], query = "") {
  const templates = getAllTemplates(mode);
  const catalog = await Promise.all(templates.map(async template => ({
    template_code: template.templateId,
    analysis_type: template.mode,
    status: "active",
    current_version: getLocalTemplateVersion(template),
    versions: [{
      status: "active",
      version: getLocalTemplateVersion(template),
      scoring_rules: { template, content_hash: await calculateTrainingTemplateContentHash(template) },
    }],
    example_videos: [],
  })));
  await page.route(`**/api/v1/training-templates?analysis_type=${mode}`, route => route.fulfill({ json: catalog }));
  await page.goto(`/pose-2d/${mode}${query}`);
  const stage = page.locator("[data-movement-stage]");
  return {
    templates,
    stage,
    active: stage.locator('button[aria-pressed="true"]'),
    preview: page.getByLabel("Preview a movement"),
    upload: page.locator("#movement-video-upload"),
  };
}

for (const { mode, first, second, menu } of scenarios) {
  test(`${mode} controls sync with the preview and dragging does not open upload`, async ({ page }) => {
    const { templates, active, preview, upload } = await openPicker(page, mode);
    await expect(active).toHaveAccessibleName(first);
    await expect(preview).toHaveValue(templates[0].templateId);
    await page.getByRole("button", { name: "Next movement" }).click();
    await expect(active).toHaveAccessibleName(second);
    await expect(preview).toHaveValue(templates[1].templateId);
    for (const label of menu) {
      await preview.selectOption({ label });
      await expect(active).toHaveAccessibleName(label);
    }
    const chosen = await preview.inputValue();

    await active.hover();
    const box = await active.boundingBox();
    if (!box) throw new Error("The selected cover is missing");
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2 - 150, box.y + box.height / 2, { steps: 12 });
    await page.mouse.up();
    const next = (templates.findIndex(t => t.templateId === chosen) + 1) % templates.length;
    await expect(preview).toHaveValue(templates[next].templateId);
    await expect(upload).not.toBeFocused();
    await expect(page).not.toHaveURL(/#movement-video-upload$/);

    await active.click();
    await expect(upload).toBeFocused();
    await expect(page.getByRole("heading", { name: "Drop your video here" })).toBeInViewport();
  });
}

test("both neighboring shooting covers switch angles without opening upload", async ({ page }) => {
  const { active, preview, upload } = await openPicker(page, "shooting");
  await expect(active).toHaveAccessibleName("Front Form Shot");
  for (const side of [-1, 1]) {
    // Click the rendered neighbor even when its duplicate is hidden from assistive technology.
    await active.hover();
    const box = await active.boundingBox();
    if (!box) throw new Error("The selected cover is missing");
    await page.mouse.click(box.x + box.width * (0.5 + side), box.y + box.height / 2);
    await expect(preview).toHaveValue(side < 0 ? "shoot_side_form_close" : "shoot_front_form_close");
    await expect(upload).not.toBeFocused();
  }
});

test("the shelf wraps, supports keyboard navigation and links the name to upload", async ({ page }) => {
  const { preview } = await openPicker(page, "training");
  const previous = page.getByRole("button", { name: "Previous movement" });
  await previous.click();
  await expect(preview).toHaveValue("jump_rope_basic_front");
  await previous.press("ArrowRight");
  await expect(preview).toHaveValue("high_knees_in_place_side");
  await page.getByRole("button", { name: "High Knees, Upload this movement" }).click();
  await expect(page.locator("#movement-video-upload")).toBeFocused();
});

test("an outdated link requires reselection and an assigned movement stays locked", async ({ page }) => {
  const { upload, active: cover } = await openPicker(page, "training", "?templateCode=wall_sit_half_hold&templateVersion=old");
  await expect(cover).toHaveAccessibleName("Wall Sit");
  await expect(upload).toContainText("This link uses an older version");
  await cover.click();
  await expect(upload).not.toBeFocused();
  await expect(upload).toContainText("Ready for upload");

  await page.route("**/api/v1/me/tasks/assigned", route => route.fulfill({
    json: { public_id: "assigned", analysis_type: "training", template_code: "pushup_reps_side" },
  }));
  await page.goto("/pose-2d/training?taskAssignmentId=assigned");
  await expect(cover).toHaveAccessibleName("Push-Up");
  await expect(page.locator('[data-movement-stage] button:enabled')).toHaveCount(1);
  await cover.press("ArrowLeft");
  await expect(cover).toHaveAccessibleName("Push-Up");
  await cover.click();
  await expect(upload).toBeFocused();
});

test.describe("mobile movement picker", () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 375, height: 812 } });

  for (const { mode, first, second } of scenarios) {
    test(`swiping changes the ${mode} movement and tapping the cover reveals upload`, async ({ page }) => {
      const { templates, stage, active, preview, upload } = await openPicker(page, mode);
      await expect(active).toHaveAccessibleName(first);
      await stage.scrollIntoViewIfNeeded();
      const box = await stage.boundingBox();
      if (!box) throw new Error("The movement picker is missing");
      const x = box.x + box.width / 2;
      const y = box.y + box.height / 2;
      const touch = await page.context().newCDPSession(page);
      await touch.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
      for (let i = 1; i <= 8; i++) {
        await touch.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: x - i * 12, y }] });
      }
      await touch.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      await touch.detach();
      await expect(preview).toHaveValue(templates[1].templateId);
      await expect(active).toHaveAccessibleName(second);
      await expect(upload).not.toBeFocused();
      await assertNoHorizontalOverflow(page);
      await active.tap();
      await expect(upload).toBeFocused();
      await expect(upload).toBeInViewport();
      await expect(page.getByRole("heading", { name: "Drop your video here" })).toBeInViewport();
    });
  }
});
