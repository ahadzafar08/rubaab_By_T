import { BRAND, BRAND_NAME } from "./lib/catalog.js";
import { DemoError, productsFor, quoteCart } from "./lib/commerce.js";
import { createShowcaseStore } from "./lib/showcase-store.js";
import { garmentArt } from "./lib/art.js";
import { header, footer, page, bagDialog, heroLooks, featuredGrid, sizeOptions, mobileNavigation, navigationIsActive } from "./lib/views.js";
import { carouselSlot, wrapIndex, pointerPose, dragOffset } from "./lib/motion.js";
import { escapeHtml as esc, icon, money } from "./lib/utils.js";

const main = document.getElementById("main");
const dialog = document.getElementById("dialog");
const toast = document.getElementById("toast");
const ui = { heroIndex: 0, homeFilter: "all", galleryIndex: 0, dialogKind: null };
let returnFocus = null;
let toastTimer;
let swipeStart = null;
let pointerFrame = 0;
let pointerSample = null;
let hoverTarget = null;
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");

// Automatic hero carousel
const HERO_ROTATION_INTERVAL = 2000;

const HERO_BACKGROUNDS = [
  "#E9E4D5", // Champagne
  "#DDE5D5", // Sage green
  "#F1DDDA", // Dusty rose
  "#E6D8C3"  // Warm sand
];

let heroRotationTimer = null;
let heroRotationPaused = false;

const motionProperties = ["--pointer-x", "--pointer-y", "--tilt-x", "--tilt-y", "--shift-x", "--shift-y"];

const store = createShowcaseStore({ onBusy: (busy) => {
    document.body.classList.toggle("is-saving", busy);
    const status = document.getElementById("connection-status");
    if (status) {
      status.textContent = busy ? "Connecting / saving..." : store.isReady() ? "Connected to local backend" : "Backend not connected";
      status.dataset.busy = String(busy);
    }
  } });

document.getElementById("header").innerHTML = header(store.getState(), new URL(window.location.href));
document.getElementById("footer").innerHTML = footer();

function currentProduct(id) {
  const product = productsFor(store.getState()).find((item) => item.id === id);
  if (!product) throw new DemoError("This sample product could not be found.");
  return product;
}

function rememberFocus() {
  const element = document.activeElement;
  if (!(element instanceof HTMLElement)) return null;
  return {
    element,
    action: element.dataset.action,
    id: element.dataset.id,
    size: element.dataset.size,
    label: element.getAttribute("aria-label"),
  };
}

function restoreFocus(saved) {
  if (!saved) return false;
  if (saved.element.isConnected) {
    saved.element.focus({ preventScroll: true });
    return true;
  }
  if (!saved.action) return false;
  const area = dialog.open ? dialog : main;
  const target = [...area.querySelectorAll("[data-action]")].find((element) =>
      element.dataset.action === saved.action && element.dataset.id === saved.id &&
      element.dataset.size === saved.size && element.getAttribute("aria-label") === saved.label);
  if (target && !target.disabled) {
    target.focus({ preventScroll: true });
    return true;
  }
  return false;
}

function syncNavigation() {
  const url = new URL(window.location.href);
  document.querySelectorAll("[data-nav-key]").forEach((anchor) => {
    const active = navigationIsActive(anchor.dataset.navKey, url);
    anchor.classList.toggle("is-active", active);
    if (active) anchor.setAttribute("aria-current", url.pathname.startsWith("/products/") ? "location" : "page");
    else anchor.removeAttribute("aria-current");
  });
}

function syncDialogTriggers() {
  document.querySelectorAll("[data-dialog-trigger]").forEach((button) => {
    button.setAttribute("aria-expanded", String(dialog.open && button.dataset.action === ui.dialogKind));
  });
}

function render({ preserveFocus = false } = {}) {
  const focus = preserveFocus ? rememberFocus() : null;
  clearMotion();
  const expanded = [...main.querySelectorAll(".inventory-item[open]")].map((item) => item.id);
  const result = store.isReady()
      ? page(new URL(window.location.href), store.getState(), { ...ui, admin: store.getAdmin() })
      : { title: "Connecting", html: `<section class="shell empty-state" aria-busy="${!store.getWarning()}"><span class="eyebrow">Daayra by TanyaK</span><h1>Connecting to your store.</h1><p>${esc(store.getWarning() || "Loading products and your saved bag from the local backend...")}</p><button class="button outline" data-action="refresh-data">Retry connection</button></section>` };
  main.innerHTML = result.html;
  document.title = `${result.title} | ${BRAND} Demo`;
  syncNavigation();
  for (const id of expanded) {
    const details = document.getElementById(id);
    if (details) details.open = true;
  }
  const count = quoteCart(store.getState()).count;
  document.querySelectorAll("[data-bag-count]").forEach((element) => { element.textContent = String(count); });
  document.querySelector(".bag-trigger").setAttribute("aria-label", `Open your bag with ${count} ${count === 1 ? "piece" : "pieces"}`);
  const warning = document.getElementById("storage-warning");
  warning.hidden = !store.getWarning();
  warning.innerHTML = store.getWarning() ? `${esc(store.getWarning())} <button class="text-link" data-action="refresh-data">Reconnect / refresh</button>` : "";
  if (dialog.open && ui.dialogKind === "bag") dialog.innerHTML = bagDialog(store.getState());
  restoreFocus(focus);

  // Restart automatic rotation after rendering the homepage
  restoreFocus(focus);

// Apply the correct background on initial render
  const hero = document.querySelector(".hero");

  if (hero) {
    hero.style.setProperty(
        "--hero-bg",
        HERO_BACKGROUNDS[ui.heroIndex % HERO_BACKGROUNDS.length]
    );
  }

  startHeroRotation();
}

function notify(message, error = false) {
  clearTimeout(toastTimer);
  toast.textContent = message;
  toast.classList.toggle("error", error);
  toast.hidden = false;
  toastTimer = setTimeout(() => { toast.hidden = true; }, error ? 8500 : 5500);
}

function showError(error, form) {
  if (!(error instanceof DemoError)) console.error("Demo action failed:", error);
  const message = error instanceof DemoError ? error.message : "That action could not be completed. Please try again or reset the demo.";
  let output = form?.isConnected ? form.querySelector("[data-error]") : null;
  if (!output && dialog.open) {
    output = dialog.querySelector("[data-dialog-error]");
    if (!output) {
      output = document.createElement("p");
      output.className = "error-text";
      output.dataset.dialogError = "";
      output.setAttribute("role", "alert");
      output.tabIndex = -1;
      (dialog.querySelector(".drawer-foot, .modal-content, .drawer-body") || dialog).append(output);
    }
  }
  if (output) {
    output.textContent = message;
    output.focus();
  } else notify(message, true);
}

function closeDialog({ restore = true } = {}) {
  if (!restore) returnFocus = null;
  ui.dialogKind = null;
  if (dialog.open) dialog.close();
  document.body.classList.remove("dialog-open");
  syncDialogTriggers();
}

function navigate(href, { replace = false, scroll = true } = {}) {
  const url = new URL(href, window.location.origin);
  if (url.origin !== window.location.origin) throw new DemoError("Only local demo navigation is supported.");
  if (window.location.pathname !== url.pathname) ui.galleryIndex = 0;
  closeDialog({ restore: false });
  window.history[replace ? "replaceState" : "pushState"]({}, "", `${url.pathname}${url.search}${url.hash}`);
  render();
  if (scroll) window.scrollTo({ top: 0, behavior: "instant" });
  main.focus({ preventScroll: true });
}

function openDialog(kind, content, title = "") {
  clearMotion();
  if (!dialog.open) returnFocus = rememberFocus();
  ui.dialogKind = kind;
  dialog.className = kind === "bag" ? "drawer" : kind === "menu" ? "modal menu-dialog" : "modal";
  dialog.setAttribute("aria-labelledby", "dialog-title");
  dialog.innerHTML = kind === "bag" ? content : `<div class="dialog-top"><h2 id="dialog-title">${esc(title)}</h2><button class="icon-button" data-action="close-dialog" aria-label="Close dialog">${icon("close")}</button></div><div class="modal-content">${content}</div>`;
  document.body.classList.add("dialog-open");
  if (!dialog.open) dialog.showModal();
  syncNavigation();
  syncDialogTriggers();
  (dialog.querySelector("[autofocus]") || dialog.querySelector("button, input, a"))?.focus();
}

function openQuickAdd(id) {
  const product = currentProduct(id);
  if (!Object.values(product.stock).some((quantity) => quantity > 0)) return openStockAlert(id);
  openDialog("quick-add", `<div class="quick-product"><div class="quick-product-art" style="--product-bg:${product.background}">${garmentArt(product)}</div><div><h3>${esc(product.name)}</h3><p>${money(product.priceMinor)} / ${esc(product.colorName)}</p><a data-link class="text-link" href="/products/${product.slug}">See the little details ${icon("arrow")}</a></div></div>
    <form data-form="add-product"><input type="hidden" name="productId" value="${product.id}"><input type="hidden" name="quantity" value="1"><div class="option-label"><span>Find your size</span>${product.collection !== "scarves" ? '<button type="button" class="text-link" data-action="size-guide">Size guide</button>' : ""}</div>${sizeOptions(product)}<p class="size-feedback" data-size-feedback>Choose an available size to add this piece.</p><button class="button wide" style="margin-top:18px">Add to your bag ${icon("plus")}</button><p class="summary-note">Saved to your server session. Nothing will be charged.</p><p class="error-text" data-error role="alert" tabindex="-1"></p></form>`, "A closer look");
}

function openStockAlert(id) {
  const product = currentProduct(id);
  openDialog("stock-alert", `<h3>Worth a little wait.</h3><p>Preview a stock notification for ${esc(product.name)}. Use a made-up email. This demo will not save it or send a message.</p><form data-form="stock-alert"><label class="field"><span>DEMO EMAIL ADDRESS</span><input name="email" type="email" placeholder="guest@example.test" required maxlength="254"></label><button class="button wide" style="margin-top:20px">Preview notification request</button><p data-form-feedback class="summary-note" role="status"></p></form>`, "When it returns");
}

function openSizeGuide() {
  openDialog("size-guide", `<p>Illustrative garment measurements only, in centimetres. Replace these with measurements for your actual products before using the design for a real store.</p>
    <div class="table-scroll"><table class="data-table"><caption class="sr-only">Sample garment measurements in centimetres</caption><thead><tr><th>Size</th><th>Chest</th><th>Hip</th><th>Top length</th></tr></thead><tbody>${["XS", "S", "M", "L", "XL"].map((size, i) => `<tr><th scope="row">${size}</th><td>${88 + i * 6}</td><td>${94 + i * 6}</td><td>${100 + i * 2}</td></tr>`).join("")}</tbody></table></div><p class="summary-note">The garments and measurements are fictional. This is not fitting advice.</p>`, "A little size guidance");
}

function submitFilters(form) {
  const data = new FormData(form);
  const params = new URLSearchParams();
  for (const [key, value] of data) if (String(value).trim()) params.set(key, String(value).trim());
  navigate(`/collections?${params}`, { replace: true, scroll: false });
}

function selectHero(index) {
  const stage = document.getElementById("hero-stage");
  if (!stage) return;
  const looks = heroLooks(store.getState());
  ui.heroIndex = wrapIndex(index, looks.length);
  const selected = looks[ui.heroIndex];
  // Change hero background when outfit changes
  const hero = stage.closest(".hero");

  if (hero) {
    hero.style.setProperty(
        "--hero-bg",
        HERO_BACKGROUNDS[ui.heroIndex % HERO_BACKGROUNDS.length]
    );
  }

  stage.querySelectorAll("[data-hero-model]").forEach((figure) => {
    const slot = carouselSlot(Number(figure.dataset.lookIndex), ui.heroIndex, looks.length);
    figure.dataset.slot = slot;
    figure.setAttribute("aria-hidden", String(slot !== "front"));
  });
  stage.querySelector("[data-hero-background]").style.setProperty("--stage-color", selected.background);
  stage.querySelector("[data-hero-glow]").style.setProperty("--glow-color", selected.color);
  stage.querySelector("[data-hero-number]").textContent = String(ui.heroIndex + 1).padStart(2, "0");
  stage.querySelector("[data-hero-name]").textContent = selected.name;
  stage.querySelector("[data-hero-description]").textContent = `${money(selected.priceMinor)} / ${selected.colorName}`;
  stage.querySelector("[data-hero-link]").setAttribute("href", `/products/${selected.slug}`);
  stage.querySelector("[data-hero-count]").textContent = `${String(ui.heroIndex + 1).padStart(2, "0")} / ${String(looks.length).padStart(2, "0")}`;
  stage.querySelector("[data-hero-announcement]").textContent = ` ${selected.name}`;
  stage.querySelectorAll('[data-action="hero-select"]').forEach((button) => {
    const active = Number(button.dataset.index) === ui.heroIndex;
    button.classList.toggle("is-active", active);
    button.setAttribute("aria-pressed", String(active));
  });
}

function changeHero(delta) {
  selectHero(ui.heroIndex + delta);
}
// Stop automatic carousel rotation
function stopHeroRotation() {
  if (heroRotationTimer !== null) {
    clearInterval(heroRotationTimer);
    heroRotationTimer = null;
  }
}

// Start automatic carousel rotation
function startHeroRotation() {
  stopHeroRotation();

  const stage = document.getElementById("hero-stage");

  if (!stage) return;
  if (reducedMotion.matches) return;
  if (document.hidden) return;
  if (dialog.open) return;
  if (heroRotationPaused) return;

  heroRotationTimer = setInterval(() => {
    const currentStage = document.getElementById("hero-stage");

    if (!currentStage || document.hidden || dialog.open) {
      stopHeroRotation();
      return;
    }

    if (heroRotationPaused || reducedMotion.matches) {
      stopHeroRotation();
      return;
    }

    changeHero(1);

  }, HERO_ROTATION_INTERVAL);
}

// Pause rotation while interacting
function pauseHeroRotation() {
  heroRotationPaused = true;
  stopHeroRotation();
}

// Resume rotation
function resumeHeroRotation() {
  heroRotationPaused = false;
  startHeroRotation();
}
function resetSurface(surface) {
  if (surface) motionProperties.forEach((name) => surface.style.removeProperty(name));
}

function clearPointerMotion() {
  if (pointerFrame) cancelAnimationFrame(pointerFrame);
  pointerFrame = 0;
  pointerSample = null;
  resetSurface(hoverTarget);
  hoverTarget = null;
}

function endHeroDrag() {
  const drag = swipeStart;
  swipeStart = null;
  if (!drag) return;
  drag.stage.classList.remove("is-dragging");
  drag.stage.style.removeProperty("--drag-x");
  if (drag.stage.hasPointerCapture(drag.pointerId)) drag.stage.releasePointerCapture(drag.pointerId);
}

function clearMotion() {
  clearPointerMotion();
  endHeroDrag();
}

function flushPointerMotion() {
  pointerFrame = 0;
  if (!pointerSample || reducedMotion.matches || !finePointer.matches) return clearPointerMotion();
  const { surface, x, y } = pointerSample;
  if (!surface.isConnected) return clearPointerMotion();
  if (!surface.matches(":hover")) return clearPointerMotion();
  const rectangle = surface.getBoundingClientRect();
  if (rectangle.width <= 0 || rectangle.height <= 0) return clearPointerMotion();
  const pose = pointerPose(x, y, rectangle);
  surface.style.setProperty("--pointer-x", `${pose.lightX.toFixed(2)}%`);
  surface.style.setProperty("--pointer-y", `${pose.lightY.toFixed(2)}%`);
  surface.style.setProperty("--tilt-x", `${pose.tiltX.toFixed(2)}deg`);
  surface.style.setProperty("--tilt-y", `${pose.tiltY.toFixed(2)}deg`);
  surface.style.setProperty("--shift-x", `${pose.shiftX.toFixed(2)}px`);
  surface.style.setProperty("--shift-y", `${pose.shiftY.toFixed(2)}px`);
}

async function handleAction(button) {
  const { action, id } = button.dataset;
  switch (action) {
    case "bag":
      if (!store.isReady()) throw new DemoError("Connect to the backend before opening your saved bag.");
      openDialog("bag", bagDialog(store.getState()));
      break;
    case "close-dialog":
      closeDialog();
      break;
    case "search":
      openDialog("search", `<form data-form="search" class="search-large"><label for="search-query" class="sr-only">Search products</label><input id="search-query" name="q" type="search" placeholder="What feels like you?" maxlength="80" autofocus><button class="icon-button" aria-label="Search products">${icon("arrow")}</button></form><p class="summary-note">Find a name, a colour, or a collection.</p><div class="search-suggestions">${["sage", "rose", "linen", "scarves"].map((term) => `<a data-link href="/collections?q=${term}">${term}</a>`).join("")}</div>`, "Find something lovely");
      break;
    case "menu":
      openDialog("menu", `${mobileNavigation(new URL(window.location.href))}<p class="summary-note">${esc(BRAND)} preview. No real payments.</p>`, `Explore ${BRAND_NAME}`);
      break;
    case "hero-prev": changeHero(-1); break;
    case "hero-next": changeHero(1); break;
    case "hero-select": selectHero(Number(button.dataset.index)); break;
    case "home-filter":
      ui.homeFilter = button.dataset.filter;
      document.querySelectorAll('[data-action="home-filter"]').forEach((tab) => {
        const active = tab.dataset.filter === ui.homeFilter;
        tab.classList.toggle("active", active);
        tab.setAttribute("aria-pressed", String(active));
      });
      document.getElementById("featured-grid").innerHTML = featuredGrid(store.getState(), ui.homeFilter);
      break;
    case "quick-add": openQuickAdd(id); break;
    case "stock-alert": openStockAlert(id); break;
    case "size-guide": openSizeGuide(); break;
    case "gallery":
      ui.galleryIndex = Number(button.dataset.index);
      render({ preserveFocus: true });
      break;
    case "zoom": {
      const product = currentProduct(id);
      openDialog("zoom", `<div class="zoom-art" style="--product-bg:${product.background}">${garmentArt(product, { scene: true, detail: ui.galleryIndex === 1, decorative: false })}</div><p class="summary-note">Original vector artwork. No product photographs were copied.</p>`, product.name);
      break;
    }
    case "product-quantity": {
      const input = button.closest(".quantity").querySelector("input");
      input.value = String(Math.max(1, Math.min(10, Number(input.value || 1) + Number(button.dataset.delta))));
      break;
    }
    case "cart-quantity":
      await store.dispatch({ type: "cart/set", productId: id, size: button.dataset.size, quantity: Number(button.dataset.quantity) });
      break;
    case "remove-item":
      await store.dispatch({ type: "cart/remove", productId: id, size: button.dataset.size });
      break;
    case "fulfill-order":
      await store.dispatch({ type: "orders/fulfill", id, status: button.dataset.status });
      notify(`Demo order marked ${button.dataset.status.toLowerCase()}. Nothing is shipped or emailed.`);
      break;
    case "refund-order":
      if (window.confirm("Simulate a refund for this demo order? No money moves, and stock is not automatically restored.")) {
        await store.dispatch({ type: "orders/refund", id });
        notify("Demo order marked refunded. No money moved. Inventory was not restocked.");
      }
      break;
    case "reset":
      if (!store.getAdmin().authenticated) {
        navigate("/admin");
        notify("Sign in as an administrator to reset shared demo data.");
        break;
      }
      if (window.confirm(`Reset ALL shared demo carts, orders, prices, and inventory for ${BRAND}? This cannot be undone. Your admin account will be kept.`)) {
        closeDialog({ restore: false });
        await store.reset();
        if (new URL(window.location.href).searchParams.has("order")) navigate("/collections");
        notify("A fresh little start. All sample data has been reset.");
      }
      break;
    case "refresh-data":
      await store.refresh();
      main.focus({ preventScroll: true });
      notify("Prices, inventory, and your bag are up to date.");
      break;
    case "admin-logout":
      await store.logout();
      main.focus({ preventScroll: true });
      notify("Signed out of the protected admin area.");
      break;
    case "toggle-password": {
      const input = button.form.elements.password;
      const reveal = input.type === "password";
      input.type = reveal ? "text" : "password";
      button.textContent = reveal ? "Hide password" : "Show password";
      button.setAttribute("aria-pressed", String(reveal));
      break;
    }
    default: throw new DemoError("This demo action is not available.");
  }
}

document.addEventListener("click", async (event) => {
  const anchor = event.target.closest("a[data-link]");
  if (anchor && event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey && !anchor.target) {
    event.preventDefault();
    try { navigate(anchor.getAttribute("href")); } catch (error) { showError(error); }
    return;
  }
  const button = event.target.closest("button[data-action]");
  if (button && !button.disabled) {
    event.preventDefault();
    button.disabled = true;
    try { await handleAction(button); } catch (error) { showError(error, button.closest("form")); }
    finally { if (button.isConnected) button.disabled = false; }
  }
});

document.addEventListener("submit", async (event) => {
  const form = event.target;
  if (!(form instanceof HTMLFormElement) || !form.dataset.form) return;
  event.preventDefault();
  const errorOutput = form.querySelector("[data-error]");
  if (errorOutput) errorOutput.textContent = "";
  const data = new FormData(form);
  const lockedControls = ["add-product", "checkout", "inventory", "admin-login"].includes(form.dataset.form)
      ? [...form.querySelectorAll("input, select, textarea, button")].map((element) => [element, element.disabled])
      : [];
  lockedControls.forEach(([element]) => { element.disabled = true; });
  const submitter = event.submitter;
  const originalLabel = submitter?.innerHTML;
  if (submitter) { submitter.disabled = true; submitter.textContent = "Please wait..."; }
  form.setAttribute("aria-busy", "true");
  try {
    switch (form.dataset.form) {
      case "search":
        navigate(`/collections?q=${encodeURIComponent(String(data.get("q") || "").trim())}`);
        break;
      case "filters":
        submitFilters(form);
        break;
      case "add-product": {
        const productId = String(data.get("productId"));
        const product = currentProduct(productId);
        const items = [{ productId, size: String(data.get("size") || ""), quantity: Number(data.get("quantity")) }];
        if (data.get("accessory")) {
          if (String(data.get("accessory")) !== product.accessory) throw new DemoError("Choose a valid matching accessory.");
          items.push({ productId: product.accessory, size: "One size", quantity: 1 });
        }
        await store.dispatch({ type: "cart/add-many", items });
        openDialog("bag", bagDialog(store.getState()));
        break;
      }
      case "checkout": {
        const order = await store.dispatch({
          type: "orders/place",
          outcome: String(data.get("outcome")),
        });
        navigate(`/checkout?order=${order.id}`, { replace: true });
        break;
      }
      case "inventory": {
        const productId = String(data.get("productId"));
        const product = currentProduct(productId);
        const text = String(data.get("price"));
        if (!/^\d{1,5}(\.\d{1,2})?$/.test(text)) throw new DemoError("Use a positive dollar amount with at most two decimal places.");
        const [dollars, cents = ""] = text.split(".");
        const priceMinor = Number(dollars) * 100 + Number(cents.padEnd(2, "0"));
        const stock = Object.fromEntries(Object.keys(product.stock).map((size) => [size, Number(data.get(`stock-${size}`))]));
        await store.dispatch({ type: "catalog/update", productId, priceMinor, stock });
        notify(`${product.name} saved to the shared store database.`);
        document.getElementById(`inventory-${productId}`)?.querySelector('button')?.focus({ preventScroll: true });
        break;
      }
      case "admin-login":
        await store.login(String(data.get("username")), String(data.get("password")));
        main.focus({ preventScroll: true });
        notify("Signed in. Your admin changes are now saved on the server.");
        break;
      case "newsletter":
        form.reset();
        notify("Newsletter preview complete. Your email was not saved, and no subscription was created.");
        break;
      case "contact":
      case "stock-alert":
        form.reset();
        form.querySelector("[data-form-feedback]").textContent = "Preview complete. Nothing was saved or sent. A real email service will be connected in the production website.";
        break;
      default: throw new DemoError("This demo form is not available.");
    }
  } catch (error) { showError(error, form); }
  finally {
    form.removeAttribute("aria-busy");
    lockedControls.forEach(([element, disabled]) => { if (element.isConnected) element.disabled = disabled; });
    if (submitter?.isConnected) { submitter.disabled = false; submitter.innerHTML = originalLabel; }
  }
});

document.addEventListener("change", (event) => {
  const target = event.target;
  if (target.matches("[data-filter-select]")) {
    try { submitFilters(target.form); } catch (error) { showError(error, target.form); }
  }
  if (target.matches('input[name="size"]')) {
    const form = target.form;
    try {
      const product = currentProduct(form.elements.productId.value);
      const feedback = form.querySelector("[data-size-feedback]");
      if (feedback) feedback.textContent = `${product.stock[target.value]} sample pieces available in ${target.value}.`;
    } catch (error) { showError(error, form); }
  }
});

document.addEventListener("keydown", (event) => {
  if (!(event.target instanceof Element)) return;
  if (event.altKey || event.ctrlKey || event.metaKey) return;
  const stage = event.target.closest("#hero-stage");
  if (!stage || !["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
  event.preventDefault();
  if (event.key === "Home") selectHero(0);
  else if (event.key === "End") selectHero(heroLooks(store.getState()).length - 1);
  else changeHero(event.key === "ArrowLeft" ? -1 : 1);
  if (event.target.closest('[data-action="hero-select"]')) {
    stage.querySelector(`[data-action="hero-select"][data-index="${ui.heroIndex}"]`).focus({ preventScroll: true });
  }
});
document.addEventListener("pointerdown", (event) => {
  if (!(event.target instanceof Element)) return;
  const stage = event.target.closest("#hero-stage");
  if (!stage || event.button !== 0 || event.target.closest("a, button, input, select, textarea")) return;
  clearPointerMotion();
  swipeStart = { x: event.clientX, y: event.clientY, pointerId: event.pointerId, stage };
  stage.setPointerCapture(event.pointerId);
});
document.addEventListener("pointermove", (event) => {
  if (swipeStart && swipeStart.pointerId === event.pointerId) {
    const delta = event.clientX - swipeStart.x;
    if (Math.abs(delta) > 6 && Math.abs(delta) > Math.abs(event.clientY - swipeStart.y)) {
      swipeStart.stage.classList.add("is-dragging");
      if (!reducedMotion.matches) swipeStart.stage.style.setProperty("--drag-x", `${dragOffset(delta)}px`);
    }
    return;
  }
  if (event.pointerType !== "mouse" || reducedMotion.matches || !finePointer.matches || dialog.open) return clearPointerMotion();
  if (!(event.target instanceof Element)) return clearPointerMotion();
  const surface = event.target.closest("[data-motion-surface]");
  if (!surface || (surface.dataset.motionSurface === "hero" && event.target.closest(".hero-navigation, .hero-product-note"))) {
    return clearPointerMotion();
  }
  if (hoverTarget !== surface) resetSurface(hoverTarget);
  hoverTarget = surface;
  pointerSample = { surface, x: event.clientX, y: event.clientY };
  if (!pointerFrame) pointerFrame = requestAnimationFrame(flushPointerMotion);
}, { passive: true });
document.addEventListener("pointerout", (event) => {
  if (!(event.target instanceof Element)) return clearPointerMotion();
  const surface = event.target.closest("[data-motion-surface]");
  if (!surface || (event.relatedTarget instanceof Node && surface.contains(event.relatedTarget))) return;
  if (hoverTarget === surface) clearPointerMotion();
  else resetSurface(surface);
});
document.addEventListener("pointerup", (event) => {
  if (!swipeStart || swipeStart.pointerId !== event.pointerId) return;
  const delta = event.clientX - swipeStart.x;
  const vertical = Math.abs(event.clientY - swipeStart.y);
  endHeroDrag();
  if (Math.abs(delta) > 40 && Math.abs(delta) > vertical) changeHero(delta < 0 ? 1 : -1);
});
document.addEventListener("pointercancel", endHeroDrag);
document.addEventListener("lostpointercapture", (event) => {
  if (swipeStart?.pointerId === event.pointerId) endHeroDrag();
});
// Pause when the mouse enters the hero
document.addEventListener("pointerover", (event) => {
  if (!(event.target instanceof Element)) return;

  const stage = event.target.closest("#hero-stage");

  if (stage && !stage.contains(event.relatedTarget)) {
    pauseHeroRotation();
  }
});

// Resume when the mouse leaves the hero
document.addEventListener("pointerout", (event) => {
  if (!(event.target instanceof Element)) return;

  const stage = event.target.closest("#hero-stage");

  if (stage && !stage.contains(event.relatedTarget)) {
    resumeHeroRotation();
  }
});

// Pause during keyboard interaction
document.addEventListener("focusin", (event) => {
  if (event.target instanceof Element &&
      event.target.closest("#hero-stage")) {
    pauseHeroRotation();
  }
});

// Resume after keyboard focus leaves
document.addEventListener("focusout", (event) => {
  if (!(event.target instanceof Element)) return;

  const stage = event.target.closest("#hero-stage");

  if (stage && !stage.contains(event.relatedTarget)) {
    resumeHeroRotation();
  }
});

// Stop when the browser tab is hidden
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    clearMotion();
    stopHeroRotation();
  } else {
    startHeroRotation();
  }
});

window.addEventListener("blur", () => {
  clearMotion();
  stopHeroRotation();
});

reducedMotion.addEventListener("change", () => {
  clearMotion();
  startHeroRotation();
});

finePointer.addEventListener("change", clearMotion);
dialog.addEventListener("click", (event) => { if (event.target === dialog) closeDialog(); });
dialog.addEventListener("cancel", (event) => { event.preventDefault(); closeDialog(); });
dialog.addEventListener("close", () => {
  if (dialog.open) return;
  document.body.classList.remove("dialog-open");
  ui.dialogKind = null;
  syncDialogTriggers();
  if (returnFocus && !restoreFocus(returnFocus)) main.focus({ preventScroll: true });
  returnFocus = null;
});
window.addEventListener("popstate", () => {
  closeDialog({ restore: false });
  ui.galleryIndex = 0;
  render();
});
window.addEventListener("focus", () => {
  if (store.isReady() && !store.isBusy() && !document.querySelector("form:focus-within")) {
    store.refresh().catch((error) => showError(error));
  }
});
window.addEventListener("online", () => {
  if (!store.isBusy()) store.refresh().catch((error) => showError(error));
});
store.subscribe(() => render({ preserveFocus: true }));
render();
store.refresh().catch((error) => showError(error));