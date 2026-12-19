import { expect, test, type Page } from "@playwright/test";

async function panel(page: Page, name: string) {
  const tabs = page.getByRole("group", { name: "Panel studio" });
  if (await tabs.isVisible()) await tabs.getByRole("button", { name, exact: true }).click();
}

test("studio changes items, respects locks and hands choices to the stylist without external requests", async ({ page }) => {
  const externalRequests: string[] = [];
  page.on("request", request => {
    const url = new URL(request.url());
    // GLTFLoader creates blob URLs for embedded textures. Compare their actual origin.
    if (url.origin !== "http://127.0.0.1:3100") externalRequests.push(url.origin);
  });
  await page.goto("/studio");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Studio 3D StyleFit");
  await expect(page.getByText("Demo contoh", { exact: true })).toBeVisible();
  await panel(page, "Outfit");
  await page.getByRole("button", { name: "Tropis", exact: true }).click();
  await page.getByRole("button", { name: "Ganti atasan", exact: true }).click();
  await expect(page.locator(".worn-row").getByRole("img", { name: "Ilustrasi Kaus biru", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Pertahankan atasan", exact: true }).click();
  await page.getByRole("button", { name: "Smart casual", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("masih terkunci");
  await expect(page.getByRole("button", { name: "Casual", exact: true })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Sejuk", exact: true }).click();
  await expect(page.locator(".worn-row").getByRole("img", { name: "Ilustrasi Jaket navy", exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Lanjutkan pilihan ke stylist" }).click();
  await expect(page).toHaveURL(/top=tee-blue/);
  await expect(page).toHaveURL(/locked=top/);
  await expect(page.getByRole("button", { name: "Pertahankan Kaus biru", exact: true })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Buat kombinasi" }).click();
  const cards = page.getByRole("article", { name: /Kombinasi/ });
  await expect(cards).toHaveCount(3);
  for (const card of await cards.all()) await expect(card).toContainText("Kaus biru");
  const secondPreview = page.getByRole("button", { name: "Lihat kombinasi 2", exact: true });
  await secondPreview.click();
  await expect(secondPreview).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Ilustrasi 2D" }).click();
  const alternative = cards.nth(1);
  for (const item of await alternative.getByRole("listitem").all()) {
    const name = (await item.innerText()).split("·")[0].trim();
    await expect(page.locator("#outfit-preview").getByRole("img", { name: `Ilustrasi ${name}`, exact: true })).toBeVisible();
  }
  expect(externalRequests).toEqual([]);
});

test("guest can add, correct, lock, and use their own clothes; a reload clears the draft", async ({ page }) => {
  await page.goto("/stylist");
  await expect(page.getByText("Contoh casual", { exact: true })).toBeVisible();
  await page.screenshot({ path: `test-results/stylist-empty-${test.info().project.name}.png`, fullPage: true });
  await expect(page.getByText("Draft sementara di tab ini.", { exact: true })).toBeVisible();
  const createOutfit = page.getByRole("button", { name: "Buat kombinasi" });
  await createOutfit.click();
  await expect(page.getByRole("main").getByRole("alert")).toContainText("Belum ada");
  const form = page.getByRole("form", { name: "Form pakaian" });
  expect((await createOutfit.boundingBox())!.y).toBeGreaterThan((await form.boundingBox())!.y);
  const category = form.getByRole("combobox", { name: "Kategori", exact: true });
  const readiness = page.getByRole("list", { name: "Kategori yang sesuai gaya dan cuaca" });
  const nameField = form.getByLabel("Nama pakaian", { exact: true });
  const detailsToggle = form.getByText("Detail gaya dan cuaca", { exact: true });
  const itemStyle = form.getByRole("combobox", { name: "Gaya yang cocok", exact: true });
  await expect(readiness.getByRole("listitem").filter({ hasText: "Belum siap" })).toHaveCount(3);
  await expect(itemStyle).toBeHidden();
  for (const [name, suggested] of [["Kaus milikku", "top"], ["Celana milikku", "bottom"], ["Sepatu milikku", "shoes"]]) {
    await expect(category).toHaveValue(suggested);
    await nameField.fill(name);
    await form.getByRole("button", { name: "Tambahkan pakaian" }).click();
  }
  await expect(readiness).not.toContainText("Belum siap");
  expect((await createOutfit.boundingBox())!.y).toBeLessThan((await form.boundingBox())!.y);
  await page.getByRole("button", { name: "Edit Kaus milikku", exact: true }).click();
  await expect(nameField).toBeFocused();
  await nameField.fill("Kaus favorit");
  await detailsToggle.press("Enter");
  await itemStyle.selectOption("casual");
  await form.getByRole("button", { name: "Simpan perubahan" }).click();
  const style = page.getByRole("combobox", { name: "Gaya", exact: true });
  await style.selectOption("smart-casual");
  await expect(readiness.getByRole("listitem").filter({ hasText: "Atasan" })).toContainText("Belum siap");
  await style.selectOption("casual");
  await expect(readiness).not.toContainText("Belum siap");
  await page.getByRole("button", { name: "Pertahankan Kaus favorit", exact: true }).click();
  await page.getByRole("button", { name: "Buat kombinasi" }).click();
  const result = page.getByRole("article", { name: "Kombinasi 1", exact: true });
  await expect(result).toContainText("Kaus favorit");
  await expect(result).toContainText("Tambahan belanja: Rp");
  await expect(result).toContainText("3 item berasal dari lemarimu");
  await page.getByRole("link", { name: "Lihat hasil outfit" }).press("Enter");
  await expect(page.getByRole("heading", { name: "Kombinasi untukmu" })).toBeFocused();
  await page.getByRole("link", { name: "Ubah pilihan" }).click();
  await expect(page.getByRole("heading", { name: "Lemari di tab ini" })).toBeFocused();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.screenshot({ path: `test-results/stylist-${test.info().project.name}.png`, fullPage: true });
  await page.getByRole("button", { name: "Hapus Kaus favorit", exact: true }).click();
  await expect(page.getByRole("main").getByRole("alert")).toContainText("Lepaskan kunci");
  await page.getByRole("combobox", { name: "Konteks cuaca", exact: true }).selectOption("cool");
  await expect(readiness.getByRole("listitem").filter({ hasText: "Outer" })).toContainText("Belum siap");
  await expect(category).toHaveValue("outer");
  await page.getByRole("button", { name: "Buat kombinasi" }).click();
  await expect(page.getByRole("main").getByRole("alert")).toContainText("outer");
  await page.getByRole("link", { name: "StyleFit AI beranda", exact: true }).click();
  await page.getByRole("navigation", { name: "Navigasi utama" }).getByRole("link", { name: "Coba stylist", exact: true }).click();
  await expect(page.getByRole("button", { name: "Edit Kaus favorit", exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByText("Lemari masih kosong.", { exact: true })).toBeVisible();
  expect(await page.evaluate(() => ({ local: Object.keys(localStorage), session: Object.keys(sessionStorage) }))).toEqual({ local: [], session: [] });
});

test("invalid query values recover to known items and keyboard controls work", async ({ page }) => {
  await page.goto("/stylist?demo=1&style=bad&weather=bad&top=unknown&locked=admin");
  await expect(page.getByRole("img", { name: "Ilustrasi Kaus putih", exact: true })).toBeVisible();
  await expect(page.getByRole("combobox", { name: "Gaya", exact: true })).toHaveValue("casual");
  await page.goto("/studio");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Lewati ke isi utama" })).toBeFocused();
  await panel(page, "Outfit");
  const photo = page.getByRole("img", { name: /Kemeja koleksi studio/ });
  await expect(photo).toBeVisible();
  await expect(photo).toHaveAttribute("src", "/avatar/pieces/Shirt.webp");
  await expect.poll(() => photo.evaluate(image => (image as HTMLImageElement).naturalWidth)).toBe(480);
  const layout = await photo.evaluate(image => {
    const photoBox = image.getBoundingClientRect();
    const hero = document.querySelector(".room-layout")!.getBoundingClientRect();
    const header = document.querySelector(".room-header")!.getBoundingClientRect();
    return {
      photoRatio: photoBox.width / photoBox.height,
      leftOffset: Math.abs(hero.left - header.left),
      rightOffset: Math.abs(hero.right - header.right),
      animation: getComputedStyle(image.parentElement!).animationName,
    };
  });
  expect(layout.photoRatio).toBeCloseTo(1, 2);
  expect(layout.leftOffset).toBeLessThan(1);
  expect(layout.rightOffset).toBeLessThan(1);
  expect(layout.animation).toBe(test.info().project.name === "mobile-360" ? "none" : "photo-arrive");

  const styleButton = page.getByRole("button", { name: "Smart casual", exact: true });
  await styleButton.focus();
  await page.keyboard.press("Enter");
  await expect(styleButton).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".worn-row").getByRole("img", { name: "Ilustrasi Kemeja biru", exact: true })).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Tropis", exact: true })).toBeFocused();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  if (test.info().project.name === "mobile-360") {
    expect(await styleButton.evaluate(element => getComputedStyle(element).transitionDuration)).toBe("0s");
  }
  await page.screenshot({ path: `test-results/demo-studio-${test.info().project.name}.png`, fullPage: true, animations: "disabled" });
});

test("guest can open a sourced inspiration and keep their own wardrobe in the stylist", async ({ page }) => {
  await page.goto("/stylist");
  const form = page.getByRole("form", { name: "Form pakaian" });
  await form.getByLabel("Nama pakaian", { exact: true }).fill("Kemeja dari lemariku");
  await form.getByRole("button", { name: "Tambahkan pakaian" }).click();
  await page.getByRole("link", { name: "Inspirasi", exact: true }).click();
  await page.getByRole("searchbox", { name: "Judul drama atau inspirasi" }).fill("Judul belum tersedia");
  await page.getByRole("button", { name: "Cari", exact: true }).click();
  await expect(page.getByRole("link", { name: "Buat gaya dari lemarimu" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Monokrom kampus" })).toHaveCount(0);
  const search = page.getByRole("searchbox", { name: "Judul drama atau inspirasi" });
  await search.fill("SUNSHINE");
  await search.press("Enter");
  await expect(page.getByRole("heading", { name: "Monokrom kampus" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.screenshot({ path: `test-results/inspiration-${test.info().project.name}.png`, fullPage: true, animations: "disabled" });
  await expect(page.getByRole("link", { name: "Sumber judul" })).toHaveAttribute("href", "https://www.netflix.com/id-en/title/83112494");
  await page.getByRole("link", { name: "Coba gaya Smart casual" }).click();
  await expect(page.getByRole("combobox", { name: "Gaya", exact: true })).toHaveValue("smart-casual");
  await expect(page.getByText("Ide awal · Monokrom kampus.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Edit Kemeja dari lemariku" })).toBeVisible();
});

test("shopping links use missing outfit categories without making price or ownership claims", async ({ page }) => {
  const externalRequests: string[] = [];
  page.on("request", request => {
    if (!["127.0.0.1", "localhost"].includes(new URL(request.url()).hostname)) externalRequests.push(request.url());
  });
  await page.goto("/stylist?inspiration=sunrise-through-the-rain");
  const recommend = page.getByRole("button", { name: "Buat kombinasi" });
  const shopping = page.getByText("Cari pelengkap di marketplace", { exact: true });
  await recommend.click();
  await shopping.click();
  await expect(page.getByText(/Harga, ongkir, dan stok perlu dicek/)).toBeVisible();
  await expect(page.getByRole("link", { name: "Cari kemeja polos putih di Shopee" }))
    .toHaveAttribute("href", "https://shopee.co.id/search?keyword=kemeja%20polos%20putih");
  await expect(page.getByRole("link", { name: "Cari kemeja polos putih di Tokopedia" }))
    .toHaveAttribute("href", "https://www.tokopedia.com/search?st=product&q=kemeja%20polos%20putih");
  await expect(page.getByRole("article", { name: /Kombinasi/ })).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.screenshot({ path: `test-results/shopping-${test.info().project.name}.png`, fullPage: true });
  const color = page.getByRole("combobox", { name: "Warna atasan dari inspirasi", exact: true });
  await color.selectOption({ label: "biru" });
  await expect(shopping).toHaveCount(0);
  await recommend.click();
  await shopping.click();
  await expect(page.getByRole("link", { name: "Cari kemeja polos biru di Shopee" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Cari kemeja polos putih di Shopee" })).toHaveCount(0);
  const form = page.getByRole("form", { name: "Form pakaian" });
  await form.getByLabel("Nama pakaian", { exact: true }).fill("Kemeja yang sudah ada");
  await form.getByRole("button", { name: "Tambahkan pakaian" }).click();
  await expect(shopping).toHaveCount(0);
  await recommend.click();
  await shopping.click();
  await expect(page.getByRole("link", { name: "Cari celana bahan lurus di Shopee" })).toBeVisible();
  await expect(page.getByRole("link", { name: /Cari kemeja/ })).toHaveCount(0);
  expect(externalRequests).toEqual([]);
});

test("3D renders the chosen outfit and supports rotation, zoom, proportions, and layering", async ({ page }) => {
  const externalRequests: string[] = [];
  page.on("request", request => {
    const url = new URL(request.url());
    if (["http:", "https:"].includes(url.protocol) && !["127.0.0.1", "localhost"].includes(url.hostname)) {
      externalRequests.push(url.href);
    }
  });
  await page.goto("/stylist?demo=1&style=smart-casual&weather=cool");
  await page.getByRole("button", { name: "Buat kombinasi" }).click();
  const firstOutfit = page.getByRole("article", { name: "Kombinasi 1", exact: true });
  await expect(firstOutfit).toContainText("Cardigan abu");
  await page.getByRole("button", { name: "Avatar 3D", exact: true }).click();
  const avatar = page.getByRole("img", { name: /Avatar 3D dengan/ });
  const rotation = page.getByRole("slider", { name: "Rotasi avatar", exact: true });
  await expect(rotation).toHaveValue("22");
  await expect(page.getByText(/Model pakaian serupa/)).toBeVisible();
  const before = await avatar.screenshot();
  await rotation.press("End");
  await expect(rotation).toHaveValue("360");
  expect((await avatar.screenshot()).equals(before)).toBe(false);

  const outer = page.getByRole("checkbox", { name: "Tampilkan outer" });
  const layered = await avatar.screenshot();
  await outer.uncheck();
  expect((await avatar.screenshot()).equals(layered)).toBe(false);
  await expect(firstOutfit).toContainText("Cardigan abu");

  const differentLook = await avatar.screenshot();
  await page.getByRole("button", { name: "Lihat kombinasi 2" }).click();
  const secondOutfit = page.getByRole("article", { name: "Kombinasi 2", exact: true });
  const names = await secondOutfit.getByRole("listitem").allTextContents();
  for (const name of names) await expect(avatar).toHaveAccessibleName(new RegExp(name.trim()));
  expect((await avatar.screenshot()).equals(differentLook)).toBe(false);

  const zoom = page.getByRole("slider", { name: "Zoom", exact: true });
  await zoom.press("ArrowRight");
  await expect(zoom).toHaveValue("101");
  const height = page.getByRole("slider", { name: "Tinggi relatif", exact: true });
  const width = page.getByRole("slider", { name: "Lebar relatif", exact: true });
  await height.press("End");
  await width.press("Home");
  await expect(height).toHaveValue("110");
  await expect(width).toHaveValue("85");
  await page.getByRole("button", { name: "Reset tampilan 3D" }).click();
  await expect(height).toHaveValue("100");
  await expect(width).toHaveValue("100");
  await expect(outer).toBeChecked();
  const reference = page.getByRole("complementary", { name: "Sumber avatar" });
  await expect(page.locator(".avatar-reference img")).toHaveCount(0);
  await expect(reference.getByRole("link", { name: "CC0" })).toBeVisible();
  const outfitFrame = await avatar.screenshot();
  await page.getByRole("button", { name: "Detail celana" }).press("Enter");
  expect((await avatar.screenshot()).equals(outfitFrame)).toBe(false);
  const face = page.getByRole("button", { name: "Detail wajah", exact: true });
  await face.press("Enter");
  await expect(face).toHaveAttribute("aria-pressed", "true");
  const faceFrame = await avatar.screenshot({ path: `test-results/avatar-face-${test.info().project.name}.png` });
  expect(faceFrame.equals(outfitFrame)).toBe(false);
  await rotation.press("PageUp");
  await rotation.press("PageUp");
  expect((await avatar.screenshot()).equals(faceFrame)).toBe(false);
  await page.getByRole("button", { name: "Reset tampilan 3D" }).click();
  await expect(page.getByRole("button", { name: "Outfit lengkap", exact: true })).toHaveAttribute("aria-pressed", "true");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.locator(".avatar-workspace").screenshot({ path: `test-results/avatar-${test.info().project.name}.png` });
  expect(externalRequests).toEqual([]);

  await avatar.evaluate(element => element.dispatchEvent(new Event("webglcontextlost")));
  await expect(page.getByRole("button", { name: "Ilustrasi 2D", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(secondOutfit).toBeVisible();
});

test("no WebGL keeps the outfit and its 2D preview available", async ({ page }) => {
  await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, options?: unknown) {
      return kind === "webgl2" ? null : Reflect.apply(getContext, this, [kind, options]);
    } as typeof getContext;
  });
  await page.goto("/stylist?demo=1");
  await page.getByRole("button", { name: "Avatar 3D", exact: true }).click();
  await expect(page.getByText(/Preview 3D tidak dapat dimuat/)).toBeVisible();
  await expect(page.getByRole("img", { name: "Ilustrasi Kaus putih" })).toBeVisible();
  await page.getByRole("button", { name: "Layering musim dingin", exact: true }).click();
  await expect(page.getByRole("list", { name: "Contoh lapisan musim dingin" })).toContainText("Rompi rajut");
  await expect(page.getByRole("button", { name: "Ilustrasi 2D", exact: true })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Buat kombinasi" }).click();
  await expect(page.getByRole("article", { name: "Kombinasi 1", exact: true })).toBeVisible();
});

test("a missing studio asset preserves attribution and the 2D outfit", async ({ page }) => {
  await page.route("**/avatar/studio-wardrobe.glb", route => route.abort());
  await page.goto("/stylist?demo=1");
  await page.getByRole("button", { name: "Avatar 3D", exact: true }).click();
  await expect(page.getByText(/Preview 3D tidak dapat dimuat/)).toBeVisible();
  await expect(page.getByRole("img", { name: "Ilustrasi Kaus putih" })).toBeVisible();
  await expect(page.getByRole("complementary", { name: "Sumber avatar" }).getByRole("link", { name: "CC0" })).toBeVisible();
});

test("a studio garment swap keeps the camera and locked pieces", async ({ page }) => {
  await page.goto("/stylist?demo=1&view=3d&locked=shoes");
  const avatar = page.getByRole("img", { name: /Avatar 3D dengan/ });
  const rotation = page.getByRole("slider", { name: "Rotasi avatar", exact: true });
  await expect(rotation).toHaveValue("22");
  await avatar.scrollIntoViewIfNeeded();
  const box = await avatar.boundingBox();
  if (!box) throw new Error("Studio canvas unavailable");
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.7, box.y + box.height / 2);
  await page.mouse.up();
  await expect(rotation).not.toHaveValue("22");
  await rotation.press("PageUp");
  const angle = await rotation.inputValue();
  await page.getByText("Coba pakaian contoh", { exact: true }).click();
  const picker = page.locator(".studio-picker");
  await expect(picker.getByRole("button", { name: "Loafers hitam" })).toBeDisabled();
  await page.getByText("Bandingkan scan sepatu", { exact: true }).click();
  await expect(page.getByRole("button", { name: "Tampilkan scan produk" })).toBeDisabled();
  const before = await avatar.screenshot();
  await picker.getByRole("button", { name: "Kemeja putih" }).press("Enter");
  await expect(avatar).toHaveAccessibleName("Avatar 3D dengan Kemeja putih, Jeans indigo, Sneakers putih");
  expect((await avatar.screenshot()).equals(before)).toBe(false);
  await expect(rotation).toHaveValue(angle);
  await page.getByRole("button", { name: "Detail celana" }).click();
  const jeans = await avatar.screenshot();
  await picker.getByRole("button", { name: "Celana abu muda" }).click();
  await expect(avatar).toHaveAccessibleName("Avatar 3D dengan Kemeja putih, Celana abu muda, Sneakers putih");
  expect((await avatar.screenshot()).equals(jeans)).toBe(false);
  await expect(picker.getByRole("button", { name: "Celana abu muda" })).toHaveAttribute("aria-pressed", "true");
});

test("the demo compares a product scan and recovers when the scan fails", async ({ page }) => {
  const fetches: string[] = [];
  page.on("request", request => {
    if (request.url().endsWith("/avatar/adistar/scan.glb")) fetches.push(request.url());
  });
  await page.route("**/avatar/adistar/scan.glb", route => route.abort(), { times: 1 });
  await page.goto("/stylist?demo=1&view=3d");
  const canvas = page.getByRole("img", { name: /Avatar 3D dengan/ });
  const rotation = page.getByRole("slider", { name: "Rotasi avatar", exact: true });
  await page.getByText("Bandingkan scan sepatu", { exact: true }).click();
  const scan = page.getByRole("button", { name: "Tampilkan scan produk" });
  const side = page.getByRole("button", { name: "Samping", exact: true });
  await side.press("Enter");
  await expect(rotation).toHaveValue("90");
  await expect(side).toHaveAttribute("aria-pressed", "true");
  const template = await canvas.screenshot();
  expect(fetches).toHaveLength(0);

  await scan.click();
  await expect(page.getByText(/Scan sepatu gagal dimuat/)).toBeVisible();
  await expect(canvas).toHaveAccessibleName(/Sneakers putih/);
  await scan.click();
  await expect(scan).toHaveAttribute("aria-pressed", "true");
  await expect(canvas).toHaveAccessibleName("Avatar 3D dengan Kaus putih, Jeans indigo, Adidas Adistar Boost M");
  expect((await canvas.screenshot()).equals(template)).toBe(false);
  await expect(page.getByText(/Sepatu memakai scan produk F32290/)).toBeVisible();
  await page.getByRole("button", { name: "Tumit", exact: true }).click();
  await expect(rotation).toHaveValue("180");

  await scan.click();
  await expect(canvas).toHaveAccessibleName(/Sneakers putih/);
  await scan.click();
  await expect(scan).toHaveAttribute("aria-pressed", "true");
  expect(fetches).toHaveLength(2);
});

test("footwear sizing works in 2D and withholds a result for a scan without a chart", async ({ page }) => {
  const assetRequests: string[] = [];
  page.on("request", request => { if (request.url().endsWith(".glb")) assetRequests.push(request.url()); });
  await page.goto("/stylist?demo=1");
  const guide = page.locator("#panduan-ukuran");
  await guide.getByText("Panduan ukuran sepatu", { exact: true }).press("Enter");
  await expect(guide).toHaveAttribute("open", "");
  const input = guide.getByRole("textbox", { name: "Panjang kaki (cm)" });
  const size = guide.getByRole("button", { name: "Cek ukuran" });
  await size.click();
  await expect(input).toHaveAttribute("aria-invalid", "true");
  await input.fill("25,9");
  await input.press("Enter");
  await expect(guide.getByText("EU 42", { exact: true })).toBeVisible();
  await expect(guide.getByRole("link", { name: "Tabel ukuran Adidas" })).toBeVisible();

  await input.fill("26,1");
  await expect(guide.getByText("EU 42", { exact: true })).toHaveCount(0);
  await size.click();
  await expect(guide.getByText("Di antara dua ukuran", { exact: false })).toBeVisible();
  await expect(guide.getByText("EU 42 2/3", { exact: true })).toBeVisible();
  await input.fill("36");
  await size.click();
  await expect(guide.getByText(/di luar rentang tabel/)).toBeVisible();

  await guide.getByRole("combobox", { name: "Produk" }).selectOption("F32290");
  await expect(guide.getByText(/Panduan ukuran belum tersedia/)).toBeVisible();
  await expect(size).toHaveCount(0);
  await guide.getByRole("combobox", { name: "Produk" }).selectOption("ID8812");
  await expect(input).toHaveValue("36");
  await expect(guide.getByText(/di luar rentang tabel/)).toHaveCount(0);
  await page.reload();
  await guide.getByText("Panduan ukuran sepatu", { exact: true }).click();
  await expect(input).toHaveValue("");
  expect(assetRequests).toEqual([]);
});

test("winter studio peels back three layers and returns to the original outfit", async ({ page }) => {
  await page.goto("/stylist?demo=1&style=smart-casual&weather=cool");
  await page.getByRole("button", { name: "Buat kombinasi" }).click();
  const outfit = page.getByRole("article", { name: "Kombinasi 1", exact: true });
  await expect(outfit).toContainText("Cardigan abu");
  await page.getByRole("button", { name: "Avatar 3D", exact: true }).click();
  const avatar = page.getByRole("img", { name: /Avatar 3D dengan/ });
  const rotation = page.getByRole("slider", { name: "Rotasi avatar", exact: true });
  await rotation.press("PageUp");
  const angle = await rotation.inputValue();

  await page.getByRole("button", { name: "Layering musim dingin", exact: true }).press("Enter");
  const layers = page.getByRole("group", { name: "Lapisan musim dingin" });
  await expect(layers.getByRole("button", { name: "Luar", exact: true })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Detail lapisan", exact: true }).click();
  await expect(avatar).toHaveAccessibleName("Avatar 3D dengan Kemeja lengan panjang, Rompi rajut, Jaket");
  const outer = await avatar.screenshot();

  await layers.getByRole("button", { name: "Tengah", exact: true }).press("Enter");
  await expect(avatar).toHaveAccessibleName("Avatar 3D dengan Kemeja lengan panjang, Rompi rajut");
  const middle = await avatar.screenshot();

  await layers.getByRole("button", { name: "Dasar", exact: true }).click();
  await expect(avatar).toHaveAccessibleName("Avatar 3D dengan Kemeja lengan panjang");
  const base = await avatar.screenshot();
  const changedArea = await page.evaluate(async (frames) => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 60;
    const ctx = canvas.getContext("2d")!;
    const pixels: Uint8ClampedArray[] = [];
    for (const frame of frames) {
      const image = new Image();
      image.src = "data:image/png;base64," + frame;
      await image.decode();
      ctx.drawImage(image, 0, 0, 60, 60);
      pixels.push(ctx.getImageData(0, 0, 60, 60).data);
    }
    return pixels.slice(1).map((current, frame) => {
      const previous = pixels[frame];
      let changed = 0;
      for (let i = 0; i < current.length; i += 4) {
        const delta = Math.abs(current[i] - previous[i]) + Math.abs(current[i + 1] - previous[i + 1])
          + Math.abs(current[i + 2] - previous[i + 2]);
        if (delta > 66) changed++;
      }
      return changed / (60 * 60);
    });
  }, [base, middle, outer].map(buffer => buffer.toString("base64")));
  // A visible layer should change the torso, not just a few pixels near a seam.
  for (const difference of changedArea) expect(difference).toBeGreaterThan(0.08);
  await expect(rotation).toHaveValue(angle);

  await page.getByRole("button", { name: "Avatar 3D", exact: true }).click();
  await expect(avatar).toHaveAccessibleName(/Cardigan abu/);
  await expect(rotation).toHaveValue(angle);
  await expect(outfit).toContainText("Cardigan abu");
});

test("studio adjusts the mannequin, wears personal pieces and hands off only the guest selection", async ({ page }) => {
  await page.goto("/studio");
  const avatar = page.locator(".stage-viewport canvas");
  await expect(page.locator(".stage-ruler")).toHaveText("172 cm", { timeout: 15000 });
  const initial = await avatar.screenshot();
  await panel(page, "Tubuh");
  const weight = page.getByRole("textbox", { name: "Berat badan (kg)" });
  await weight.fill("999");
  await expect(weight).toHaveAttribute("aria-invalid", "true");
  await expect(page.getByRole("slider", { name: "Berat badan" })).toHaveValue("65");
  await weight.fill("104");
  await expect(weight).toHaveAttribute("aria-invalid", "false");
  await expect.poll(async () => (await avatar.screenshot()).equals(initial)).toBe(false);
  const heavier = await avatar.screenshot();
  await page.getByRole("textbox", { name: "Tinggi badan (cm)" }).fill("158");
  await expect(page.locator(".stage-ruler")).toHaveText("158 cm");
  await expect.poll(async () => (await avatar.screenshot()).equals(heavier)).toBe(false);
  const shorter = await avatar.screenshot();
  await page.getByRole("button", { name: "Manekin", exact: true }).press("Enter");
  await expect(avatar).toHaveAccessibleName(/Manekin 3D/);
  await expect.poll(async () => (await avatar.screenshot()).equals(shorter)).toBe(false);
  await page.getByRole("button", { name: "Putar ke kanan" }).click();
  await expect(page.getByText("42°", { exact: true })).toBeVisible();
  await panel(page, "Lemari");
  await page.getByRole("button", { name: "Pakai Kemeja putih" }).click();
  await expect(avatar).toHaveAccessibleName(/Kemeja putih/);
  const add = page.getByRole("button", { name: "Tambah pakaian" });
  const form = page.getByRole("dialog");
  for (const [slot, name] of [["top", "Kaus favorit"], ["bottom", "Denim pribadi"], ["shoes", "Sneakers baru"]]) {
    await add.click();
    await form.getByLabel("Kategori").selectOption(slot);
    await form.getByLabel("Nama pakaian").fill(name);
    await form.getByRole("button", { name: "hijau" }).click();
    await form.getByRole("button", { name: "Simpan dan pakai" }).click();
    await expect(avatar).toHaveAccessibleName(new RegExp(name));
  }
  await expect(avatar).not.toHaveAccessibleName(/Kemeja putih|Jaket navy/);
  await expect(page.getByText("42°", { exact: true })).toBeVisible();
  await panel(page, "Outfit");
  await page.getByRole("button", { name: "Pertahankan atasan" }).click();
  await page.getByRole("link", { name: "Lanjutkan pilihan ke stylist" }).click();
  await expect(page).toHaveURL(/\/stylist\?from=studio&view=3d$/);
  await expect(page.locator("#outfit-preview canvas")).toHaveAccessibleName(/Kaus favorit, Denim pribadi, Sneakers baru/);
  await expect(weight).toHaveValue("104", { timeout: 15000 });
  await expect(page.getByRole("button", { name: "Pertahankan Kaus favorit" })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Buat kombinasi" }).click();
  await expect(page.getByRole("article", { name: "Kombinasi 1" })).toContainText("3 item berasal dari lemarimu");
  expect(await page.evaluate(() => [Object.keys(localStorage), Object.keys(sessionStorage)])).toEqual([[], []]);
  await page.reload();
  await expect(page.getByText("Lemari masih kosong.")).toBeVisible();
  await page.goto("/studio");
  await panel(page, "Tubuh");
  await expect(weight).toHaveValue("65");
});

test("studio keeps selections when WebGL is lost and can recreate the mannequin", async ({ page }) => {
  await page.goto("/studio");
  await expect(page.locator(".stage-ruler")).toBeVisible({ timeout: 15000 });
  await page.getByRole("button", { name: "Pakai Kemeja biru" }).click();
  await page.locator(".stage-viewport canvas").evaluate(canvas => canvas.dispatchEvent(new Event("webglcontextlost")));
  await expect(page.locator(".flat-stage").getByRole("img", { name: "Ilustrasi Kemeja biru" })).toBeVisible();
  await page.getByRole("button", { name: "Coba lagi" }).click();
  await expect(page.locator(".stage-ruler")).toBeVisible({ timeout: 15000 });
  await expect(page.locator(".stage-viewport canvas")).toHaveAccessibleName(/Kemeja biru/);
  await page.getByRole("button", { name: "Perluas tampilan" }).click();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Perluas tampilan" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

async function shirtFile(page: Page, reverse = false) {
  const data = await page.evaluate(back => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 600;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, 600, 600);
    ctx.fillStyle = "#2447aa";
    ctx.fill(new Path2D("M50 160L140 80L250 65Q300 132 350 65L460 80L550 160L492 255L452 230L452 545L148 545L148 230L108 255Z"));
    ctx.fillStyle = back ? "#20ee39" : "#fa2034";
    ctx.fillRect(150, 200, 300, 110);
    ctx.fillStyle = "white";
    ctx.font = "bold 96px Arial";
    ctx.fillText(back ? "82" : "SF", 235, 285);
    return canvas.toDataURL().split(",")[1];
  }, reverse);
  return { name: "private.png", mimeType: "image/png", buffer: Buffer.from(data, "base64") };
}

// Sample the actual WebGL output. A colored thumbnail or solid tint alone must fail.
async function printPixels(page: Page, back = false) {
  const shot = await page.locator(".stage-viewport canvas").screenshot();
  return page.evaluate(async ({ png, back }) => {
    const img = new Image();
    img.src = "data:image/png;base64," + png;
    await img.decode();
    const canvas = document.createElement("canvas");
    canvas.width = img.width;
    canvas.height = img.height;
    const context = canvas.getContext("2d")!;
    context.drawImage(img, 0, 0);
    // In the default full-body camera the fixture's print sits on the
    // chest. Exclude the floor, controls and skin tones from the sample.
    const { data } = context.getImageData(img.width * .42, img.height * .28, img.width * .16, img.height * .16);
    let count = 0;
    for (let i = 0; i < data.length; i += 4) {
      const [r, g, b] = [data[i], data[i + 1], data[i + 2]];
      const primary = back ? g : r;
      if (primary > 140 && primary > 2 * Math.max(b, back ? r : g)) count++;
    }
    return count;
  }, { png: shot.toString("base64"), back });
}

test("campaign previews turn with the keyboard and lead to the studio", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("STYLEFIT");
  expect(await page.evaluate(() => document.body.scrollWidth <= innerWidth)).toBe(true);
  if (!await page.evaluate(() => matchMedia("(prefers-reduced-motion: reduce)").matches)) {
    await page.getByRole("button", { name: "Jeda animasi" }).click();
    await expect(page.locator(".silk")).toHaveAttribute("data-paused", "true");
  } else await expect(page.locator(".silk-toggle")).toBeHidden();
  const jacket = page.locator(".showcase canvas");
  await expect(jacket).toBeVisible({ timeout: 15000 });
  const sand = await jacket.screenshot();
  const navy = page.getByRole("button", { name: "Biru malam" });
  await navy.click();
  await expect(navy).toHaveAttribute("aria-pressed", "true");
  await expect.poll(async () => (await jacket.screenshot()).equals(sand)).toBe(false);
  await page.screenshot({ path: `test-results/landing-${test.info().project.name}.png` });
  const next = page.getByRole("button", { name: "Tampilan berikutnya" });
  await next.click();
  const piece = page.locator(".showcase canvas");
  await expect(piece).toBeVisible({ timeout: 15000 });
  const first = await piece.screenshot();
  await piece.press("ArrowRight");
  expect((await piece.screenshot()).equals(first)).toBe(false);
  await next.click();
  await expect(piece).toHaveAccessibleName(/Sneaker 3D/);
  await expect(piece).toBeVisible({ timeout: 15000 });
  await next.click();
  await expect(piece).toHaveAccessibleName(/Jaket angin 3D/);
  await expect(navy).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("link", { name: "Studio 3D" }).click();
  await expect(page.getByRole("button", { name: "Unggah foto baju" })).toBeVisible();
});

test("local front and reverse photos project onto the mannequin without network uploads", async ({ page }) => {
  const unexpected: string[] = [];
  page.on("request", req => {
    if (req.method() === "POST" || new URL(req.url()).origin !== "http://127.0.0.1:3100") unexpected.push(req.url());
  });
  await page.goto("/");
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Unggah foto baju" }).click();
  await (await chooser).setFiles({ name: "bad.png", mimeType: "image/png", buffer: Buffer.from("<svg/>") });
  await expect(page.locator(".pitch").getByRole("alert")).toContainText("JPG");
  await page.locator('input[type="file"][aria-label]').setInputFiles(await shirtFile(page));
  await expect(page).toHaveURL(/\/studio$/);
  await expect(page.getByLabel("Potongan 3D")).toHaveValue("Tee");
  await expect(page.locator(".stage-ruler")).toBeVisible({ timeout: 15000 });
  await expect.poll(() => printPixels(page)).toBeGreaterThan(80);
  await page.screenshot({ path: `test-results/photo-fit-${test.info().project.name}.png` });
  if (await page.locator(".photo-measures").isVisible()) {
    await page.locator(".photo-measures > summary").click();
    await page.locator(".photo-measures").getByRole("textbox", { name: "Berat badan (kg)" }).fill("73");
    await page.locator(".photo-measures > summary").click();
  }
  await page.getByLabel("Geser horizontal").press("ArrowRight");
  await page.locator('input[type="file"][aria-label]').last().setInputFiles(await shirtFile(page, true));
  await expect(page.getByText("180°", { exact: true })).toBeVisible();
  await expect(page.getByLabel("Geser horizontal")).toHaveValue("0");
  await expect.poll(() => printPixels(page, true)).toBeGreaterThan(80);
  await page.getByRole("button", { name: "Foto depan", exact: true }).click();
  await expect(page.getByLabel("Geser horizontal")).toHaveValue("1");
  await expect.poll(() => printPixels(page)).toBeGreaterThan(80);
  await page.getByLabel("Nama pakaian").fill("Seragam SF");
  await page.getByRole("button", { name: "Simpan ke lemari" }).click();
  await expect(page.getByRole("button", { name: "Lepas Seragam SF" })).toBeVisible();
  await expect.poll(() => printPixels(page)).toBeGreaterThan(80);
  await page.getByRole("button", { name: "Hapus foto Seragam SF" }).click();
  await expect(page.getByRole("img", { name: "Foto Seragam SF" })).toHaveCount(0);
  await expect(page.getByRole("img", { name: "Ilustrasi Seragam SF" }).first()).toBeVisible();
  await expect.poll(() => printPixels(page)).toBe(0);
  await expect(page.getByRole("button", { name: "Lepas Seragam SF" })).toBeVisible();
  await page.locator('input[type="file"][aria-label]').setInputFiles(await shirtFile(page));
  await page.getByLabel("Terapkan foto ke").selectOption({ label: "Seragam SF" });
  await page.getByRole("button", { name: "Pakai di tab ini" }).click();
  await expect(page.getByRole("button", { name: "Milikku (1)" })).toBeVisible();
  await expect.poll(() => printPixels(page)).toBeGreaterThan(80);
  expect(unexpected).toEqual([]);
  expect(await page.evaluate(() => [Object.keys(localStorage), Object.keys(sessionStorage)])).toEqual([[], []]);
});

test("photo fitting survives 3D loss, change of cut and cancellation", async ({ page }) => {
  await page.goto("/studio");
  await page.locator('input[type="file"][aria-label]').setInputFiles("public/demo/windbreaker.webp");
  await page.getByLabel("Potongan 3D").selectOption("Outer");
  await expect(page.locator(".stage-ruler")).toBeVisible({ timeout: 15000 });
  await page.locator(".stage-viewport canvas").evaluate(canvas => canvas.dispatchEvent(new Event("webglcontextlost")));
  await expect(page.locator(".flat-stage").getByRole("img", { name: "Foto Jaket dari foto" })).toBeVisible();
  await page.getByRole("button", { name: "Coba lagi" }).click();
  await expect(page.locator(".stage-ruler")).toBeVisible({ timeout: 15000 });
  await page.getByRole("button", { name: "Batalkan foto" }).click();
  await expect(page.getByRole("button", { name: "Milikku (0)" })).toBeVisible();
});

test("shared navigation and garment artwork work on guest routes", async ({ page }) => {
  await page.goto("/stylist");
  const nav = page.getByRole("navigation", { name: "Navigasi utama" });
  await expect(nav.getByRole("link", { name: "Coba stylist" })).toHaveAttribute("aria-current", "page");
  for (const path of ["lookbook", "akun", "admin/inspirasi", "tidak-ada"]) {
    if (path === "lookbook") await nav.getByRole("link", { name: "Lookbook saya" }).click();
    else await page.goto("/" + path);
    await expect(page).toHaveURL(new RegExp("/" + path + "$"));
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.locator('img[src*="sunrise"]')).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.screenshot({ path: "test-results/" + path.replace("/", "-") + "-" + test.info().project.name + ".png" });
  }
  await page.getByRole("link", { name: "Buka Studio 3D" }).click();
  await expect(page.locator(".stage-ruler")).toBeVisible({ timeout: 15000 });
  await page.screenshot({ path: "test-results/studio-" + test.info().project.name + ".png" });
});

test("photo drape changes silhouette in 3D and survives a comparison and save", async ({ page }) => {
  await page.goto("/studio");
  await page.locator('input[type="file"][aria-label]').setInputFiles(await shirtFile(page));
  await expect(page.locator(".stage-ruler")).toBeVisible({ timeout: 15000 });
  const stage = page.locator(".stage-viewport canvas");
  const control = (name: string) => page.getByRole("button", { name, exact: true });
  await control("Model dasar").click();
  const base = await stage.screenshot();
  await control("Ikuti foto").click();
  await page.getByLabel("Lebar dada datar (cm)").selectOption("57");
  await page.getByLabel("Panjang total (cm)").selectOption("72");
  await page.getByLabel("Jenis bahan").selectOption("rayon");
  await expect(control("Lentur")).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByLabel("Lebar potongan", { exact: true })).toBeDisabled();
  await control("Lentur").click();
  await page.getByLabel("Lebar bawah baju").press("End");
  await page.getByLabel("Panjang lengan").press("End");
  await expect(page.getByLabel("Lebar bawah baju")).toHaveValue("118");
  await expect.poll(() => printPixels(page)).toBeGreaterThan(80);
  const shaped = await stage.screenshot();
  expect(shaped.equals(base)).toBe(false);
  await control("Putar ke kanan").click();
  await expect(page.getByText("30°", { exact: true })).toBeVisible();
  await control("Model dasar").click();
  await expect(page.getByLabel("Panjang lengan")).toBeDisabled();
  const side = await stage.screenshot();
  await control("Ikuti foto").click();
  await expect(page.getByLabel("Panjang lengan")).toHaveValue("145");
  await expect(page.getByText("30°", { exact: true })).toBeVisible();
  expect((await stage.screenshot()).equals(side)).toBe(false);
  await control("Simpan ke lemari").click();
  await expect(control("Lepas Kaus dari foto")).toBeVisible();
  await expect.poll(() => printPixels(page)).toBeGreaterThan(80);
});

test("close-up keeps the viewing angle and shows the uploaded tee binding", async ({ page }) => {
  await page.goto("/studio");
  await page.locator('input[type="file"][aria-label]').setInputFiles(await shirtFile(page));
  await expect(page.locator(".stage-ruler")).toBeVisible({ timeout: 15000 });
  const stage = page.locator(".stage-viewport canvas");
  await page.getByRole("button", { name: "Detail kerah" }).press("Enter");
  await expect(page.locator(".stage-ruler")).toBeHidden();
  const collar = page.getByLabel("Tinggi kerah");
  await collar.press("End");
  await page.getByLabel("Warna kerah").fill("#00ff00");
  await expect.poll(() => printPixels(page, true)).toBeGreaterThan(30);
  await page.getByRole("button", { name: "Model dasar" }).click();
  await expect(collar).toBeDisabled();
  await expect.poll(() => printPixels(page, true)).toBe(0);
  await page.getByRole("button", { name: "Ikuti foto" }).click();
  await expect(collar).toHaveValue("100");
  await stage.press("ArrowRight");
  await page.getByRole("button", { name: "Seluruh tubuh" }).click();
  await expect(page.getByText("15°", { exact: true })).toBeVisible();
  await expect(page.locator(".stage-ruler")).toBeVisible();
  await page.getByLabel("Potongan 3D").selectOption("Shirt");
  await expect(collar).toHaveCount(0);
  await expect(page.getByText(/Kancing belum terdeteksi/)).toBeVisible();
});

test("saved photo can be corrected, canceled and reopened without creating or equipping another item", async ({ page }) => {
  await page.goto("/studio");
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  await page.locator('input[type="file"][aria-label]').setInputFiles(await shirtFile(page));
  await expect(page.locator(".stage-ruler")).toBeVisible({ timeout: 15000 });
  const collar = page.getByLabel("Tinggi kerah");
  await collar.press("End");
  await button("Simpan ke lemari").click();
  await button("Lepas Kaus dari foto").click();
  const edit = button("Edit foto Kaus dari foto");
  await edit.click();
  await expect(collar).toHaveValue("100");
  await collar.press("Home");
  await button("Urungkan perubahan").click();
  await expect(collar).toHaveValue("100");
  await button("Ulangi perubahan").click();
  await expect(collar).toHaveValue("0");
  await button("Batalkan foto").click();
  await edit.click();
  await expect(collar).toHaveValue("100");
  await expect(page.getByLabel("Potongan 3D").locator("option")).toHaveCount(2);
  await collar.press("Home");
  await button("Simpan perubahan").click();
  await expect(button("Pakai Kaus dari foto")).toBeVisible();
  await expect(button("Milikku (1)")).toBeVisible();
  await edit.click();
  await expect(collar).toHaveValue("0");
  await button("Batalkan foto").click();
  await button("Hapus foto Kaus dari foto").click();
  await expect(edit).toHaveCount(0);
  await expect(button("Pakai Kaus dari foto")).toBeVisible();
});

test("travel plan reuses clothes, updates quantities and survives internal navigation only", async ({ page }) => {
  await page.goto("/stylist");
  const form = page.getByRole("form", { name: "Form pakaian" });
  const click = (name: string) => page.getByRole("button", { name, exact: true }).click();
  for (const name of ["Kaus biru", "Jeans tua", "Sepatu putih"]) {
    await form.getByLabel("Nama pakaian", { exact: true }).fill(name);
    await click("Tambahkan pakaian");
  }
  await page.getByRole("link", { name: "Rencanakan perjalanan" }).click();
  await page.getByLabel("Tujuan perjalanan").fill("Bandung");
  await page.getByLabel("Cuaca manual").selectOption("cool");
  await expect(page.getByText(/Belum ada outer/)).toBeVisible();
  await page.getByLabel("Cuaca manual").selectOption("tropical");
  for (const [name, date] of [["Jalan sore", "2027-05-05"], ["Museum", "2027-05-04"]]) {
    await page.getByLabel("Nama kegiatan").fill(name);
    await page.getByLabel("Tanggal kegiatan").fill(date);
    await click("Masukkan ke jadwal");
  }
  await expect(page.locator(".trip-row").first()).toContainText("Museum");
  await expect(page.locator(".trip-banner")).toContainText("2 kegiatan · 3 item unik · 3 barang bawaan");
  await page.getByLabel("Sudah dikemas Kaus biru").check();
  await click("Tambah jumlah Kaus biru");
  await expect(page.getByLabel("Sudah dikemas Kaus biru")).not.toBeChecked();
  await expect(page.locator(".trip-banner")).toContainText("4 barang bawaan");
  await click("Edit kegiatan Museum");
  await page.getByLabel("Nama kegiatan").fill("Galeri");
  await click("Simpan kegiatan");
  for (const box of await page.locator(".bag-line input").all()) await box.check();
  await expect(page.getByText("Semua sudah dikemas")).toBeVisible();
  expect(await page.evaluate(() => document.body.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: "test-results/packing-" + test.info().project.name + ".png", fullPage: true });
  await page.getByRole("link", { name: "Atur lemari" }).click();
  await page.getByRole("link", { name: "Rencanakan perjalanan" }).click();
  await expect(page.getByText("Semua sudah dikemas")).toBeVisible();
  await click("Coba lagi outfit Galeri");
  await expect(page.locator(".trip-form canvas[aria-label*='3D']")).toBeVisible({ timeout: 15000 });
  await click("Tutup pratinjau");
  await click("Hapus kegiatan Galeri");
  await expect(page.locator(".trip-row")).toHaveCount(1);
  await page.reload();
  await expect(page.getByLabel("Tujuan perjalanan")).toHaveValue("");
  await expect(page.locator(".bag-line")).toHaveCount(0);
});

test("local body scan drives measured clothing and can be cleared", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "Use a fixed full-body render as the local scan fixture");
  await page.setViewportSize({width:1440,height:1100});
  await page.goto("/studio");
  await expect(page.locator(".stage-ruler")).toBeVisible({ timeout: 15000 });
  await page.getByRole("button",{ name:"Tropis", exact:true }).click();
  const stage = page.locator(".stage-viewport canvas");
  const buffer = await stage.screenshot();
  const scan = page.locator(".body-scan").first();
  await scan.locator("summary").click();
  await scan.locator('input[type="file"]').setInputFiles({name:"render.png",mimeType:"image/png",buffer});
  await expect(scan.getByRole("slider")).toHaveCount(4,{ timeout: 15000 });
  await page.locator('input[type="file"][aria-label]').setInputFiles(await shirtFile(page));
  await page.getByLabel("Lebar dada datar (cm)").selectOption("52");
  await page.getByLabel("Jenis bahan").selectOption("cotton");
  const before = await stage.screenshot();
  const waist = scan.getByRole("slider",{name:/Lebar pinggang/});
  await waist.press("End");
  await expect.poll(async () => (await stage.screenshot()).equals(before)).toBe(false);
  await scan.getByRole("button",{name:"Pulihkan hasil pindai"}).click();
  await expect.poll(async () => (await stage.screenshot()).equals(before)).toBe(true);
  await scan.getByRole("button",{name:"Hapus hasil pindai"}).click();
  await expect(scan.getByRole("slider")).toHaveCount(0);
});
