import { BRAND, BRAND_NAME } from "./lib/catalog.js";
import { DemoError, productsFor, quoteCart } from "./lib/commerce.js";
import { createStore, STORAGE_KEY } from "./lib/store.js";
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
const motionProperties = ["--pointer-x", "--pointer-y", "--tilt-x", "--tilt-y", "--shift-x", "--shift-y"];

const store = createStore({
  getItem: (key) => window.localStorage.getItem(key),
  setItem: (key, value) => window.localStorage.setItem(key, value),
  removeItem: (key) => window.localStorage.removeItem(key),
});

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
  const result = page(new URL(window.location.href), store.getState(), ui);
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
  warning.innerHTML = store.getWarning() ? `${esc(store.getWarning())} <button class="text-link" data-action="reset">Reset demo</button>` : "";
  if (dialog.open && ui.dialogKind === "bag") dialog.innerHTML = bagDialog(store.getState());
  restoreFocus(focus);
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
    <form data-form="add-product"><input type="hidden" name="productId" value="${product.id}"><input type="hidden" name="quantity" value="1"><div class="option-label"><span>Find your size</span>${product.collection !== "scarves" ? '<button type="button" class="text-link" data-action="size-guide">Size guide</button>' : ""}</div>${sizeOptions(product)}<p class="size-feedback" data-size-feedback>Choose an available size to add this piece.</p><button class="button wide" style="margin-top:18px">Add to your bag ${icon("plus")}</button><p class="summary-note">Browser-local demo. Nothing will be charged.</p><p class="error-text" data-error role="alert" tabindex="-1"></p></form>`, "A closer look");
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

function handleAction(button) {
  const { action, id } = button.dataset;
  switch (action) {
    case "bag":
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
      store.dispatch({ type: "cart/set", productId: id, size: button.dataset.size, quantity: Number(button.dataset.quantity) });
      break;
    case "remove-item":
      store.dispatch({ type: "cart/remove", productId: id, size: button.dataset.size });
      break;
    case "fulfill-order":
      store.dispatch({ type: "orders/fulfill", id, status: button.dataset.status });
      notify(`Demo order marked ${button.dataset.status.toLowerCase()}. Nothing is shipped or emailed.`);
      break;
    case "refund-order":
      if (window.confirm("Simulate a refund for this demo order? No money moves, and stock is not automatically restored.")) {
        store.dispatch({ type: "orders/refund", id });
        notify("Demo order marked refunded. No money moved. Inventory was not restocked.");
      }
      break;
    case "reset":
      if (window.confirm(`Reset your sample bag, orders, prices, and inventory? This removes only ${BRAND} demo data from this browser.`)) {
        closeDialog({ restore: false });
        store.reset();
        if (new URL(window.location.href).searchParams.has("order")) navigate("/collections");
        notify("A fresh little start. All sample data has been reset.");
      }
      break;
    default: throw new DemoError("This demo action is not available.");
  }
}

document.addEventListener("click", (event) => {
  const anchor = event.target.closest("a[data-link]");
  if (anchor && event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey && !anchor.target) {
    event.preventDefault();
    try { navigate(anchor.getAttribute("href")); } catch (error) { showError(error); }
    return;
  }
  const button = event.target.closest("button[data-action]");
  if (button && !button.disabled) {
    event.preventDefault();
    try { handleAction(button); } catch (error) { showError(error, button.closest("form")); }
  }
});

document.addEventListener("submit", (event) => {
  const form = event.target;
  if (!(form instanceof HTMLFormElement) || !form.dataset.form) return;
  event.preventDefault();
  const errorOutput = form.querySelector("[data-error]");
  if (errorOutput) errorOutput.textContent = "";
  const data = new FormData(form);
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
        store.dispatch({ type: "cart/add-many", items });
        openDialog("bag", bagDialog(store.getState()));
        break;
      }
      case "checkout": {
        const id = `DEMO-${crypto.randomUUID().replaceAll("-", "").slice(0, 12).toUpperCase()}`;
        const order = store.dispatch({
          type: "orders/place", id,
          outcome: String(data.get("outcome")),
          createdAt: new Date().toISOString(),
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
        store.dispatch({ type: "catalog/update", productId, priceMinor, stock });
        notify(`${product.name} updated in this browser's sample store.`);
        break;
      }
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
document.addEventListener("visibilitychange", () => { if (document.hidden) clearMotion(); });
window.addEventListener("blur", clearMotion);
reducedMotion.addEventListener("change", clearMotion);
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
window.addEventListener("storage", (event) => {
  if (event.key === STORAGE_KEY || event.key === null) {
    store.refresh();
    notify("This browser's demo data was updated in another tab.");
  }
});
store.subscribe(() => render({ preserveFocus: true }));
render();


// ----public/lib/art.js
import { escapeHtml } from "./utils.js";

let serial = 0;

export function garmentArt(product, { scene = false, detail = false, decorative = true } = {}) {
  const id = `illustration-${++serial}`;
  const { color, accent, background, collection, design } = product;
  const dress = collection === "dresses";
  const scarf = collection === "scarves";
  const garment = dress
    ? "M173 164 144 177 118 285 143 295 165 244 157 329 117 527 Q210 552 303 527L264 329 254 244 279 295 303 285 277 177 245 163 228 151 188 151Z"
    : "M173 164 144 177 118 285 143 295 165 244 162 443 Q210 455 260 443L254 244 279 295 303 285 277 177 245 163 228 151 188 151Z";
  const motif = design === "flower"
    ? `<g fill="${accent}" opacity=".58"><ellipse cx="22" cy="17" rx="4" ry="8"/><ellipse cx="22" cy="31" rx="4" ry="8"/><ellipse cx="15" cy="24" rx="8" ry="4"/><ellipse cx="29" cy="24" rx="8" ry="4"/><circle cx="22" cy="24" r="3" fill="${color}"/><circle cx="58" cy="64" r="2"/></g>`
    : design === "sprig"
      ? `<g fill="none" stroke="${accent}" stroke-width="1.2" opacity=".65"><path d="M20 57q15-18 9-39M27 38q-12-2-12-12M29 31q12-1 12-10M24 47q12 0 16-10"/></g><g fill="${accent}" opacity=".5"><ellipse cx="16" cy="25" rx="3" ry="7" transform="rotate(-35 16 25)"/><ellipse cx="41" cy="20" rx="3" ry="7" transform="rotate(40 41 20)"/></g>`
      : `<g stroke="${accent}" fill="none" stroke-width="1.4" opacity=".72"><path d="M13 77Q39 55 23 22M25 49Q7 46 10 32M27 39q17-5 16-18M26 59q18-1 20-15"/><path d="M25 23c-9 1-13-6-8-10 5-4 12 1 8 10Z"/></g><g fill="${accent}" opacity=".65"><path d="M27 43q-14 2-17-11 12-1 17 11M27 38q1-14 16-17-1 13-16 17M29 57q4-12 17-13-3 12-17 13"/></g>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${detail ? "115 185 195 245" : "0 0 420 620"}" class="garment-art" ${decorative ? 'aria-hidden="true"' : `role="img" aria-label="Original illustration of ${escapeHtml(product.name)}"`}>
    <defs>
      <linearGradient id="${id}-cloth" x1="0" y1="0" x2="1" y2=".15"><stop stop-color="#fff" stop-opacity=".26"/><stop offset=".22" stop-color="#fff" stop-opacity=".03"/><stop offset=".43" stop-color="#241a20" stop-opacity=".18"/><stop offset=".65" stop-color="#fff" stop-opacity=".16"/><stop offset="1" stop-color="#241a20" stop-opacity=".24"/></linearGradient>
      <linearGradient id="${id}-sheen" x1="0" y1="0" x2="1" y2=".8"><stop stop-color="#fff" stop-opacity=".2"/><stop offset=".46" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#201b18" stop-opacity=".12"/></linearGradient>
      <linearGradient id="${id}-hair" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#4b382e"/><stop offset=".6" stop-color="#302922"/><stop offset="1" stop-color="#181412"/></linearGradient>
      <radialGradient id="${id}-skin" cx=".3" cy=".25" r=".85"><stop stop-color="#dfb296"/><stop offset="1" stop-color="#b77e5f"/></radialGradient>
      <pattern id="${id}-pattern" width="67" height="88" patternUnits="userSpaceOnUse" patternTransform="rotate(-8)">${motif}</pattern>
      <pattern id="${id}-weave" width="5" height="5" patternUnits="userSpaceOnUse"><path d="M0 1h5M1 0v5" stroke="#fff" stroke-width=".4" opacity=".11"/><path d="M0 4h5M4 0v5" stroke="#201b18" stroke-width=".35" opacity=".08"/></pattern>
      <clipPath id="${id}-cut"><path d="${garment}"/></clipPath>
      <linearGradient id="${id}-paper" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#fff" stop-opacity=".5"/><stop offset=".6" stop-color="#fff" stop-opacity=".04"/><stop offset="1" stop-color="#161413" stop-opacity=".08"/></linearGradient>
    </defs>
    ${scene ? `<rect width="420" height="620" fill="${background}"/><rect width="420" height="620" fill="url(#${id}-paper)"/><path d="M47 620V224a163 163 0 0 1 326 0v396Z" fill="#fff" opacity=".25"/><path d="M28 620V207a182 182 0 0 1 364 0v413" fill="none" stroke="#fff" stroke-opacity=".55"/><path d="M0 570q210-34 420 0v50H0" fill="#000" opacity=".025"/>` : ""}
    <ellipse cx="209" cy="578" rx="107" ry="15" fill="#33271f" opacity=".045"/>
    <ellipse cx="209" cy="578" rx="89" ry="10" fill="#33271f" opacity=".13"/>
    <path d="m171 420-8 130 32 4 20-123 11 123 32-4-8-130Z" fill="${scarf ? "#a89986" : color}"/>
    <path d="m171 420-8 130 32 4 20-123 11 123 32-4-8-130Z" fill="url(#${id}-cloth)"/>
    <path d="m180 444-7 101m18-100-3 105m46-109 6 106" fill="none" stroke="#fff" stroke-opacity=".14" stroke-width="2"/>
    <path d="m167 548-8 24q-1 6 11 6h28l-3-26M226 552l-2 25h30q12-1 8-8l-7-21" fill="#8e6b4e"/>
    <path d="m161 573 35 1m31 0 32-1" fill="none" stroke="#d1b596" stroke-width="3"/>
    <path d="M172 136q-25-66 20-81 40-13 62 31 13 29-1 73l-35 24-48-30Z" fill="url(#${id}-hair)"/>
    <path d="M192 122v37q16 22 35 0v-37" fill="#bf896b"/>
    <path d="M192 132q20 13 35-1v13q-16 12-35-1Z" fill="#a77357" opacity=".5"/>
    <path d="M182 88q1-25 26-25 34 0 32 34l-4 24q-9 22-27 22-17-1-26-24Z" fill="url(#${id}-skin)"/>
    <path d="M178 99q-9-34 21-43 36-8 46 29l-4 21q-9-32-21-33-7 15-33 17l-1 20Z" fill="url(#${id}-hair)"/>
    <path d="M184 77q16-23 36-12m-30 13q14-16 28-11" fill="none" stroke="#96705a" stroke-opacity=".24" stroke-width="1.4"/>
    <path d="m214 98 2 14-5 2m-7 13q7 3 13-1" fill="none" stroke="#9a644c" stroke-width="1.6" stroke-linecap="round"/>
    <path d="m193 97 8-1m22 0 8 1" stroke="#5d4435" stroke-width="2" stroke-linecap="round"/>
    <circle cx="184" cy="115" r="3.5" fill="#d6b273"/><circle cx="236" cy="115" r="3.5" fill="#d6b273"/>
    <path d="m118 281-4 20q-2 13 7 15 7 0 11-15l11-11M279 290l9 21q7 10 13 4 4-4-1-17l-1-15" fill="#bf896b"/>
    <path d="${garment}" fill="${scarf ? "#d9ceb9" : color}"/>
    ${!scarf ? `<path d="${garment}" fill="url(#${id}-pattern)"/>` : ""}
    <path d="${garment}" fill="url(#${id}-weave)"/>
    <path d="${garment}" fill="url(#${id}-cloth)"/>
    <g clip-path="url(#${id}-cut)">
      <path d="M181 199q23 86-14 331l25 9q25-213 5-338Z" fill="#fff" opacity=".09"/>
      <path d="M225 196q-12 126 15 340l21-7q-29-195-19-328Z" fill="#201b18" opacity=".085"/>
      <path d="m146 183-18 98 9 3 28-109Z" fill="#fff" opacity=".12"/>
      <path d="m268 183 27 98-9 3-35-109Z" fill="#201b18" opacity=".12"/>
    </g>
    <g clip-path="url(#${id}-cut)" fill="none" stroke="${scarf ? "#b3a58f" : accent}" opacity=".76">
      <path d="M186 157q22 37 44 0" stroke-width="6"/>
      <path d="M181 159q26 47 54 0" stroke-width="1.2" stroke-dasharray="1 4" stroke-linecap="round"/>
      <path d="M208 183v82" stroke-width="2"/>
      <path d="${dress ? "M106 514q105 32 210 0M106 524q105 32 210 0" : "M150 429q60 17 121 0M150 438q60 17 121 0"}" stroke-width="3"/>
      <path d="${dress ? "M106 505q105 32 210 0" : "M150 420q60 17 121 0"}" stroke-width="3" stroke-dasharray="1 7" stroke-linecap="round"/>
      <path d="m118 274 29 10m-32-2 30 11m132-10 29-10m-27 20 29-11" stroke-width="3"/>
    </g>
    <g clip-path="url(#${id}-cut)" fill="${accent}" opacity=".85"><circle cx="208" cy="206" r="2.2"/><circle cx="208" cy="224" r="2.2"/><circle cx="208" cy="242" r="2.2"/></g>
    <g clip-path="url(#${id}-cut)" fill="none" stroke="#241d17" stroke-opacity=".16" stroke-width="1.5">
      <path d="m180 233-6 170m27-172-2 191m24-185 9 184m8-184 9 169"/>
      ${dress ? '<path d="m160 346-19 171m47-170-7 184m47-183 13 181m10-179 29 168"/>' : ""}
    </g>
    ${scarf ? `<path d="M177 147q-29 24-17 98l6 138 38 47-14-175q-11-51 8-70 16-15 36 2l-1 161 27 144 35-21-29-142 3-141q-5-41-38-41-35-11-54 0Z" fill="${color}"/><path d="M177 147q-29 24-17 98l6 138 38 47-14-175q-11-51 8-70 16-15 36 2l-1 161 27 144 35-21-29-142 3-141q-5-41-38-41-35-11-54 0Z" fill="url(#${id}-pattern)"/><path d="M177 147q-29 24-17 98l6 138 38 47-14-175q-11-51 8-70 16-15 36 2l-1 161 27 144 35-21-29-142 3-141q-5-41-38-41-35-11-54 0Z" fill="url(#${id}-sheen)"/><path d="m173 167-1 188m82-169-9 146 27 128" fill="none" stroke="${accent}" stroke-width="2" opacity=".65"/>` : `<path d="m255 182 25 101" stroke="${accent}" stroke-opacity=".3" stroke-width="2"/>`}
  </svg>`;
}

// public/lib/catalog.js

export const BRAND_NAME = "Dastoor";
export const BRAND_DESIGNER = "TK";
export const BRAND = `${BRAND_NAME} by ${BRAND_DESIGNER}`;
export const CURRENCY = "USD";
export const FREE_SHIPPING = 15000;
export const SHIPPING_FEE = 800;
export const SIZES = ["XS", "S", "M", "L", "XL"];
export const COLLECTIONS = [
  { id: "all", name: "All pieces", description: "A little of everything you love." },
  { id: "sets", name: "Everyday sets", description: "Effortlessly put together. Beautifully at ease." },
  { id: "dresses", name: "Easy dresses", description: "For days that become your favourite memories." },
  { id: "scarves", name: "The finishing touch", description: "A softer layer. A little more possibility." },
];

const stock = (counts = [3, 7, 8, 5, 2]) => Object.fromEntries(SIZES.map((size, i) => [size, counts[i]]));
const make = (id, name, collection, priceMinor, color, accent, background, design, details = {}) => ({
  id, slug: id, name, collection, priceMinor, color, accent, background, design,
  colorName: "Seasonal colour",
  subtitle: "An easy silhouette, a thoughtful little detail.",
  description: "A considered piece for your everyday wardrobe. A relaxed silhouette, an easy drape, and little details that make getting dressed feel like a good part of the day.",
  fabric: "Illustrated cotton-linen blend",
  care: "Sample care guidance: a gentle cold wash, shade dry, and a little love. Replace with your actual product instructions.",
  stock: collection === "scarves" ? { "One size": 10 } : stock(),
  newArrival: false,
  bestSeller: false,
  ...details,
});

export const PRODUCTS = [
  make("terra-set", "Terra", "sets", 9800, "#a44d39", "#e5b789", "#efdfd3", "botanical", {
    colorName: "Warm terracotta", subtitle: "The everyday, a little warmer.", bestSeller: true, newArrival: true,
    description: "Meet your slow-morning-to-sunset set. A warm terracotta tunic, an airy straight-leg trouser, and a botanical print that feels like a little garden of your own.",
    stock: stock([3, 8, 6, 4, 0]), accessory: "sandstone-scarf",
  }),
  make("sage-story", "Sage Story", "sets", 11200, "#65765d", "#d8d4ac", "#e3e7da", "sprig", {
    colorName: "Soft sage", subtitle: "A breath of fresh air.", bestSeller: true, newArrival: true,
    accessory: "sandstone-scarf",
  }),
  make("quiet-rose", "Quiet Rose", "dresses", 10400, "#b87d83", "#efd4c3", "#f0e0dd", "flower", {
    colorName: "Dusty rose", subtitle: "Softness is a state of mind.", bestSeller: true,
    fabric: "Illustrated soft woven cotton", accessory: "petal-scarf",
  }),
  make("dusk-blue", "Dusk Blue", "sets", 10800, "#536e88", "#d9cbb1", "#dce5eb", "botanical", {
    colorName: "Evening blue", subtitle: "A little calm to carry with you.", bestSeller: true,
  }),
  make("evening-muse", "Evening Muse", "dresses", 14500, "#51404f", "#d8ba87", "#e7dde5", "sprig", {
    colorName: "Mulberry", subtitle: "Stay a little longer.", newArrival: true,
  }),
  make("saffron-morning", "Saffron Morning", "sets", 9200, "#ba8740", "#f5ddb3", "#eee4ce", "flower", {
    colorName: "Golden saffron", subtitle: "Bring your own sunshine.", newArrival: true,
  }),
  make("cloud-linen", "Cloud Linen", "sets", 8800, "#dfd4bd", "#948169", "#ebe8e0", "sprig", {
    colorName: "Natural linen", subtitle: "Nothing extra. Everything you need.",
  }),
  make("lilac-hours", "Lilac Hours", "dresses", 11800, "#9a88af", "#ead9ca", "#e9e3ee", "botanical", {
    colorName: "Lavender mist", subtitle: "For the beautifully unplanned.", newArrival: true,
  }),
  make("fern-tunic", "Fern", "sets", 8400, "#49675c", "#cfca9e", "#dce5df", "flower", {
    colorName: "Deep fern", subtitle: "A little closer to nature.",
  }),
  make("sandstone-scarf", "Sandstone", "scarves", 2800, "#c6a58a", "#f0ded0", "#ece1d5", "sprig", {
    colorName: "Warm sand", subtitle: "The layer that goes with everything.", fabric: "Illustrated lightweight modal",
  }),
  make("petal-scarf", "Petal", "scarves", 2800, "#ba8c9a", "#f0d6de", "#eee0e5", "flower", {
    colorName: "Petal pink", subtitle: "A soft finishing note.", fabric: "Illustrated lightweight modal", newArrival: true,
  }),
  make("midnight-wrap", "Midnight Wrap", "scarves", 5800, "#353946", "#b7a184", "#dedfe6", "botanical", {
    colorName: "Midnight ink", subtitle: "Some things are worth waiting for.", stock: { "One size": 0 },
  }),
];

export function findProduct(id) {
  return PRODUCTS.find((product) => product.id === id);
}

export function filterProducts(products, { query = "", collection = "all", size = "", sort = "featured", available = false } = {}) {
  const search = query.trim().toLowerCase();
  const result = products.filter((product) => {
    const matchesQuery = `${product.name} ${product.colorName} ${product.subtitle} ${product.collection}`.toLowerCase().includes(search);
    const matchesCollection = collection === "all" || product.collection === collection;
    const matchesSize = !size || (product.stock[size] ?? 0) > 0;
    const inStock = !available || Object.values(product.stock).some((quantity) => quantity > 0);
    return matchesQuery && matchesCollection && matchesSize && inStock;
  });
  if (sort === "price-asc") result.sort((a, b) => a.priceMinor - b.priceMinor || a.name.localeCompare(b.name));
  if (sort === "price-desc") result.sort((a, b) => b.priceMinor - a.priceMinor || a.name.localeCompare(b.name));
  if (sort === "name") result.sort((a, b) => a.name.localeCompare(b.name));
  if (sort === "new") result.sort((a, b) => Number(b.newArrival) - Number(a.newArrival));
  return result;
}


//--- scripts/check.mjs
import { execFileSync } from "node:child_process";
import { readdir } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
async function check(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name.startsWith(".")) continue;
    const file = join(directory, entry.name);
    if (entry.isDirectory()) await check(file);
    else if (/\.(js|mjs)$/.test(entry.name)) execFileSync(process.execPath, ["--check", file], { stdio: "inherit" });
  }
}
await check(root);
console.log("All demo JavaScript files passed syntax checking.");


//------ public/lib/commerce.js
import { PRODUCTS, FREE_SHIPPING, SHIPPING_FEE, findProduct } from "./catalog.js";

export class DemoError extends Error {
  constructor(message) {
    super(message);
    this.name = "DemoError";
  }
}

export const initialState = () => ({ version: 1, cart: [], orders: [], overrides: {} });
export const lineKey = (id, size) => `${id}:${size}`;
const integer = (value, min, max) => Number.isSafeInteger(value) && value >= min && value <= max;
const requireValue = (condition, message) => { if (!condition) throw new DemoError(message); };
const isRecord = (value) => value !== null && typeof value === "object" && !Array.isArray(value);

export function productsFor(state) {
  return PRODUCTS.map((product) => ({
    ...product,
    priceMinor: state.overrides[product.id]?.priceMinor ?? product.priceMinor,
    stock: { ...product.stock, ...state.overrides[product.id]?.stock },
  }));
}

export function quoteCart(state) {
  const products = productsFor(state);
  const lines = state.cart.map((line) => {
    const product = products.find((candidate) => candidate.id === line.productId);
    requireValue(product && Object.hasOwn(product.stock, line.size), "An item in your bag is no longer available. Reset the demo to recover.");
    return { ...line, product, key: lineKey(line.productId, line.size), totalMinor: product.priceMinor * line.quantity };
  });
  const subtotalMinor = lines.reduce((sum, line) => sum + line.totalMinor, 0);
  const shippingMinor = !lines.length || subtotalMinor >= FREE_SHIPPING ? 0 : SHIPPING_FEE;
  const errors = lines.filter((line) => line.quantity > line.product.stock[line.size])
    .map((line) => `${line.product.name} (${line.size}) has only ${line.product.stock[line.size]} available. Update your bag.`);
  return {
    lines, subtotalMinor, shippingMinor, taxMinor: 0,
    totalMinor: subtotalMinor + shippingMinor,
    count: lines.reduce((sum, line) => sum + line.quantity, 0),
    errors,
    canCheckout: lines.length > 0 && errors.length === 0,
  };
}

export function applyAction(state, action) {
  const products = productsFor(state);
  const product = products.find((item) => item.id === action.productId);
  if (action.type === "cart/add-many") {
    requireValue(Array.isArray(action.items) && action.items.length > 0 && action.items.length <= 5, "Choose between one and five items.");
    let next = state;
    for (const item of action.items) {
      requireValue(isRecord(item), "Choose a valid item.");
      next = applyAction(next, { ...item, type: "cart/add" }).state;
    }
    return { state: next };
  }
  if (action.type === "cart/add" || action.type === "cart/set") {
    requireValue(product, "This piece could not be found.");
    requireValue(Object.hasOwn(product.stock, action.size), "Please choose a size.");
    requireValue(integer(action.quantity, 1, 10), "Choose a quantity between 1 and 10.");
    const existing = state.cart.find((line) => line.productId === product.id && line.size === action.size);
    const quantity = action.type === "cart/add" ? (existing?.quantity ?? 0) + action.quantity : action.quantity;
    requireValue(quantity <= 10, "You can add up to 10 of each size in this demo.");
    requireValue(quantity <= product.stock[action.size], `Only ${product.stock[action.size]} available in ${action.size}.`);
    const cart = state.cart.filter((line) => line.productId !== product.id || line.size !== action.size);
    cart.push({ productId: product.id, size: action.size, quantity });
    return { state: { ...state, cart } };
  }
  if (action.type === "cart/remove") {
    return { state: { ...state, cart: state.cart.filter((line) => line.productId !== action.productId || line.size !== action.size) } };
  }
  if (action.type === "catalog/update") {
    requireValue(product, "This piece could not be found.");
    requireValue(integer(action.priceMinor, 100, 1000000), "The demo price must be between $1 and $10,000.");
    requireValue(isRecord(action.stock), "Enter the inventory for each size.");
    requireValue(Object.keys(action.stock).length === Object.keys(product.stock).length, "Supply inventory for every size.");
    for (const [size, quantity] of Object.entries(action.stock)) {
      requireValue(Object.hasOwn(product.stock, size) && integer(quantity, 0, 100), "Inventory must be a whole number from 0 to 100 for a valid size.");
    }
    return { state: { ...state, overrides: { ...state.overrides, [product.id]: { priceMinor: action.priceMinor, stock: { ...action.stock } } } } };
  }
  if (action.type === "orders/place") {
    requireValue(action.outcome === "approved" || action.outcome === "declined", "Choose a demo payment outcome.");
    if (action.outcome === "declined") throw new DemoError("Demo payment declined. Nothing was charged, and your bag and inventory are unchanged.");
    requireValue(/^DEMO-[A-Z0-9]{12}$/.test(action.id), "The demo order reference is invalid.");
    requireValue(typeof action.createdAt === "string" && Number.isFinite(Date.parse(action.createdAt)), "The order date is invalid.");
    const previous = state.orders.find((order) => order.id === action.id);
    if (previous) {
      requireValue(state.cart.length === 0, "This order reference was already used. Please try again.");
      return { state, result: previous };
    }
    const quote = quoteCart(state);
    requireValue(quote.lines.length > 0, "Your bag is empty.");
    requireValue(quote.errors.length === 0, quote.errors[0]);
    const overrides = { ...state.overrides };
    for (const line of quote.lines) {
      const current = overrides[line.productId] ?? { priceMinor: line.product.priceMinor, stock: { ...line.product.stock } };
      overrides[line.productId] = {
        ...current,
        stock: { ...current.stock, [line.size]: current.stock[line.size] - line.quantity },
      };
    }
    const order = {
      id: action.id, createdAt: action.createdAt, status: "Placed",
      subtotalMinor: quote.subtotalMinor, shippingMinor: quote.shippingMinor, totalMinor: quote.totalMinor,
      lines: quote.lines.map((line) => ({
        productId: line.productId, name: line.product.name, size: line.size,
        quantity: line.quantity, priceMinor: line.product.priceMinor,
      })),
    };
    return { state: { ...state, cart: [], overrides, orders: [order, ...state.orders].slice(0, 50) }, result: order };
  }
  if (action.type === "orders/fulfill" || action.type === "orders/refund") {
    const order = state.orders.find((item) => item.id === action.id);
    requireValue(order, "This demo order was not found in this browser.");
    const next = action.type === "orders/refund" ? "Refunded" : action.status;
    const allowed = { Placed: ["Packed", "Refunded"], Packed: ["Shipped", "Refunded"], Shipped: ["Refunded"], Refunded: [] };
    requireValue(allowed[order.status].includes(next), "That order status change is not available.");
    return { state: { ...state, orders: state.orders.map((item) => item.id === order.id ? { ...item, status: next } : item) } };
  }
  throw new DemoError("This demo action is not supported.");
}

export function validateSavedState(value) {
  requireValue(isRecord(value) && value.version === 1, "Saved demo data uses an unsupported format.");
  requireValue(Array.isArray(value.cart) && value.cart.length <= 60, "Saved bag data is invalid.");
  requireValue(Array.isArray(value.orders) && value.orders.length <= 50 && isRecord(value.overrides), "Saved demo data is invalid.");
  const seen = new Set();
  const cart = value.cart.map((line) => {
    requireValue(isRecord(line), "Saved bag data is invalid.");
    const product = findProduct(line.productId);
    requireValue(product && Object.hasOwn(product.stock, line.size) && integer(line.quantity, 1, 10), "Saved bag data contains an invalid item.");
    const key = lineKey(line.productId, line.size);
    requireValue(!seen.has(key), "Saved bag contains duplicate items.");
    seen.add(key);
    return { productId: product.id, size: line.size, quantity: line.quantity };
  });
  let clean = { ...initialState(), cart };
  for (const [productId, override] of Object.entries(value.overrides)) {
    requireValue(isRecord(override), "Saved product settings are invalid.");
    clean = applyAction(clean, { type: "catalog/update", productId, priceMinor: override.priceMinor, stock: override.stock }).state;
  }
  const orderIds = new Set();
  const orders = value.orders.map((order) => {
    requireValue(isRecord(order) && /^DEMO-[A-Z0-9]{12}$/.test(order.id) && !orderIds.has(order.id), "Saved order data is invalid.");
    orderIds.add(order.id);
    requireValue(typeof order.createdAt === "string" && Number.isFinite(Date.parse(order.createdAt)), "Saved order dates are invalid.");
    requireValue(["Placed", "Packed", "Shipped", "Refunded"].includes(order.status), "Saved order status is invalid.");
    requireValue(Array.isArray(order.lines) && order.lines.length > 0 && order.lines.length <= 60, "Saved order lines are invalid.");
    const lines = order.lines.map((line) => {
      requireValue(isRecord(line), "Saved order line is invalid.");
      const product = findProduct(line.productId);
      requireValue(product && Object.hasOwn(product.stock, line.size), "Saved order product is invalid.");
      requireValue(typeof line.name === "string" && line.name.length <= 100 && integer(line.quantity, 1, 10) && integer(line.priceMinor, 100, 1000000), "Saved order amounts are invalid.");
      return { productId: product.id, name: line.name, size: line.size, quantity: line.quantity, priceMinor: line.priceMinor };
    });
    const subtotalMinor = lines.reduce((total, line) => total + line.priceMinor * line.quantity, 0);
    requireValue(order.subtotalMinor === subtotalMinor && [0, SHIPPING_FEE].includes(order.shippingMinor) && order.totalMinor === subtotalMinor + order.shippingMinor, "Saved order totals do not match.");
    return { id: order.id, createdAt: order.createdAt, status: order.status, lines, subtotalMinor, shippingMinor: order.shippingMinor, totalMinor: order.totalMinor };
  });
  return { ...clean, orders };
}

//- index.html

<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="theme-color" content="#ffffff">
    <meta name="robots" content="noindex, nofollow">
    <meta name="description" content="Dastoor by TK: an original, interactive fashion storefront demonstration. Sample products, original illustrations, and simulated checkout.">
    <title>Dastoor by TK | Beautifully everyday</title>
    <link rel="icon" href="/favicon.svg" type="image/svg+xml">
    <link rel="preload" href="/fonts/viaoda-libre-latin.woff2" as="font" type="font/woff2" crossorigin>
    <link rel="preload" href="/fonts/instrument-sans-latin.woff2" as="font" type="font/woff2" crossorigin>
    <link rel="stylesheet" href="/styles.css">
    <script src="/app.js" type="module"></script>
  </head>
  <body>
    <a class="skip-link" href="#main">Skip to content</a>
    <div id="header"></div>
    <div id="storage-warning" class="storage-warning" role="alert" hidden></div>
    <main id="main" tabindex="-1">
      <div class="shell initial-loading">
        <span class="eyebrow">Dastoor by TK</span>
        <h1>A little beauty for<br>the everyday.</h1>
        <p>Loading your local storefront preview...</p>
      </div>
    </main>
    <div id="footer"></div>
    <dialog id="dialog" aria-label="Store dialog"></dialog>
    <div id="toast" class="toast" role="status" aria-live="polite" hidden></div>
    <noscript>
      <div class="noscript-notice">This interactive sample uses JavaScript for its catalogue, browser-local bag, and simulated orders. Enable JavaScript to explore. No real payments are available.</div>
    </noscript>
  </body>
</html>

//---- public/fonts/instrument-sans-ofl.txt

Copyright 2022 The Instrument Sans Project Authors (https://github.com/Instrument/instrument-sans)

This Font Software is licensed under the SIL Open Font License, Version 1.1.
This license is copied below, and is also available with a FAQ at:
https://scripts.sil.org/OFL


-----------------------------------------------------------
SIL OPEN FONT LICENSE Version 1.1 - 26 February 2007
-----------------------------------------------------------

PREAMBLE
The goals of the Open Font License (OFL) are to stimulate worldwide
development of collaborative font projects, to support the font creation
efforts of academic and linguistic communities, and to provide a free and
open framework in which fonts may be shared and improved in partnership
with others.

The OFL allows the licensed fonts to be used, studied, modified and
redistributed freely as long as they are not sold by themselves. The
fonts, including any derivative works, can be bundled, embedded,
redistributed and/or sold with any software provided that any reserved
names are not used by derivative works. The fonts and derivatives,
however, cannot be released under any other type of license. The
requirement for fonts to remain under this license does not apply
to any document created using the fonts or their derivatives.

DEFINITIONS
"Font Software" refers to the set of files released by the Copyright
Holder(s) under this license and clearly marked as such. This may
include source files, build scripts and documentation.

"Reserved Font Name" refers to any names specified as such after the
copyright statement(s).

"Original Version" refers to the collection of Font Software components as
distributed by the Copyright Holder(s).

"Modified Version" refers to any derivative made by adding to, deleting,
or substituting -- in part or in whole -- any of the components of the
Original Version, by changing formats or by porting the Font Software to a
new environment.

"Author" refers to any designer, engineer, programmer, technical
writer or other person who contributed to the Font Software.

PERMISSION & CONDITIONS
Permission is hereby granted, free of charge, to any person obtaining
a copy of the Font Software, to use, study, copy, merge, embed, modify,
redistribute, and sell modified and unmodified copies of the Font
Software, subject to the following conditions:

1) Neither the Font Software nor any of its individual components,
in Original or Modified Versions, may be sold by itself.

2) Original or Modified Versions of the Font Software may be bundled,
redistributed and/or sold with any software, provided that each copy
contains the above copyright notice and this license. These can be
included either as stand-alone text files, human-readable headers or
in the appropriate machine-readable metadata fields within text or
binary files as long as those fields can be easily viewed by the user.

3) No Modified Version of the Font Software may use the Reserved Font
Name(s) unless explicit written permission is granted by the corresponding
Copyright Holder. This restriction only applies to the primary font name as
presented to the users.

4) The name(s) of the Copyright Holder(s) or the Author(s) of the Font
Software shall not be used to promote, endorse or advertise any
Modified Version, except to acknowledge the contribution(s) of the
Copyright Holder(s) and the Author(s) or with their explicit written
permission.

5) The Font Software, modified or unmodified, in part or in whole,
must be distributed entirely under this license, and must not be
distributed under any other license. The requirement for fonts to
remain under this license does not apply to any document created
using the Font Software.

TERMINATION
This license becomes null and void if any of the above conditions are
not met.

DISCLAIMER
THE FONT SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND,
EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO ANY WARRANTIES OF
MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT
OF COPYRIGHT, PATENT, TRADEMARK, OR OTHER RIGHT. IN NO EVENT SHALL THE
COPYRIGHT HOLDER BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY,
INCLUDING ANY GENERAL, SPECIAL, INDIRECT, INCIDENTAL, OR CONSEQUENTIAL
DAMAGES, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING
FROM, OUT OF THE USE OR INABILITY TO USE THE FONT SOFTWARE OR FROM
OTHER DEALINGS IN THE FONT SOFTWARE.


// public/lib/motion.js
export function wrapIndex(index, count) {
  if (!Number.isInteger(index) || !Number.isInteger(count) || count < 1) {
    throw new RangeError("Carousel indices must be integers and the item count must be positive.");
  }
  return ((index % count) + count) % count;
}

export function carouselSlot(index, activeIndex, count) {
  if (!Number.isInteger(index) || !Number.isInteger(activeIndex)) {
    throw new RangeError("Carousel indices must be integers.");
  }
  const offset = wrapIndex(index - activeIndex, count);
  if (offset === 0) return "front";
  if (offset === 1) return "right";
  if (offset === count - 1) return "left";
  return "back";
}

export function pointerPose(clientX, clientY, rectangle) {
  const { left, top, width, height } = rectangle;
  if (![clientX, clientY, left, top, width, height].every(Number.isFinite) || width <= 0 || height <= 0) {
    throw new RangeError("Pointer motion requires finite coordinates and a visible surface.");
  }
  const x = Math.max(0, Math.min(1, (clientX - left) / width));
  const y = Math.max(0, Math.min(1, (clientY - top) / height));
  return {
    lightX: x * 100,
    lightY: y * 100,
    tiltX: (0.5 - y) * 6,
    tiltY: (x - 0.5) * 8,
    shiftX: (x - 0.5) * 18,
    shiftY: (y - 0.5) * 12,
  };
}

export function dragOffset(distance) {
  if (!Number.isFinite(distance)) throw new RangeError("Drag distance must be finite.");
  return Math.max(-60, Math.min(60, distance * 0.25));
}

// test/motion.test.mjs
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { wrapIndex, carouselSlot, pointerPose, dragOffset } from "../public/lib/motion.js";
import { initialState } from "../public/lib/commerce.js";
import { heroLooks, heroStage } from "../public/lib/views.js";

describe("continuous hero scene state", () => {
  it("wraps both directions and large jumps without invalid positions", () => {
    assert.equal(wrapIndex(4, 4), 0);
    assert.equal(wrapIndex(-1, 4), 3);
    assert.equal(wrapIndex(13, 4), 1);
    assert.equal(wrapIndex(-9, 4), 3);
    assert.equal(wrapIndex(0, 1), 0);
  });
  it("keeps exactly one model in each depth slot for every featured look", () => {
    for (let active = 0; active < 4; active++) {
      const slots = Array.from({ length: 4 }, (_, index) => carouselSlot(index, active, 4));
      assert.deepEqual([...slots].sort(), ["back", "front", "left", "right"]);
      assert.equal(slots[active], "front");
      assert.equal(slots[wrapIndex(active - 1, 4)], "left");
      assert.equal(slots[wrapIndex(active + 1, 4)], "right");
    }
  });
  it("rejects invalid indices and counts explicitly", () => {
    for (const [index, count] of [[0, 0], [0, -1], [NaN, 4], [1.5, 4], ["1", 4], [1, 2.5]]) {
      assert.throws(() => wrapIndex(index, count), RangeError);
    }
    assert.throws(() => carouselSlot("0", 0, 4), RangeError);
    assert.throws(() => carouselSlot(0, NaN, 4), RangeError);
  });
  it("renders the same four model keys and one accessible selected look at each position", () => {
    const state = initialState();
    const looks = heroLooks(state);
    for (let active = 0; active < looks.length; active++) {
      const html = heroStage(state, active);
      const modelKeys = [...html.matchAll(/data-hero-model="([^"]+)"/g)].map((match) => match[1]);
      assert.deepEqual(modelKeys, looks.map((product) => product.id));
      assert.equal((html.match(/data-slot="front"/g) || []).length, 1);
      assert.equal((html.match(/class="stage-figure"[^>]*aria-hidden="false"/g) || []).length, 1);
      assert.equal((html.match(/aria-pressed="true"/g) || []).length, 1);
      assert.match(html, new RegExp(`data-action="hero-select" data-index="${active}"[^>]*aria-pressed="true"`));
      assert.ok(html.includes(`data-hero-link href="/products/${looks[active].slug}"`));
      assert.ok(html.includes(`<h3 data-hero-name>${looks[active].name}</h3>`));
      assert.match(html, /The looks do not rotate automatically/);
    }
  });
  it("normalizes a wrapped initial render", () => {
    const html = heroStage(initialState(), -1);
    assert.match(html, /data-hero-name>Dusk Blue/);
    assert.match(html, /data-hero-count>04 \/ 04/);
  });
});

describe("bounded interaction motion", () => {
  const rectangle = { left: 100, top: 50, width: 200, height: 300 };
  it("keeps a centered pointer neutral", () => {
    assert.deepEqual(pointerPose(200, 200, rectangle), {
      lightX: 50, lightY: 50, tiltX: 0, tiltY: 0, shiftX: 0, shiftY: 0,
    });
  });
  it("limits tilt, image displacement and lighting at the surface edges", () => {
    assert.deepEqual(pointerPose(-500, -500, rectangle), {
      lightX: 0, lightY: 0, tiltX: 3, tiltY: -4, shiftX: -9, shiftY: -6,
    });
    assert.deepEqual(pointerPose(5000, 5000, rectangle), {
      lightX: 100, lightY: 100, tiltX: -3, tiltY: 4, shiftX: 9, shiftY: 6,
    });
  });
  it("rejects invalid geometry instead of producing NaN CSS values", () => {
    assert.throws(() => pointerPose(NaN, 200, rectangle), RangeError);
    assert.throws(() => pointerPose(200, 200, { ...rectangle, width: 0 }), RangeError);
    assert.throws(() => pointerPose(200, 200, { ...rectangle, height: -1 }), RangeError);
    assert.throws(() => pointerPose(200, 200, { ...rectangle, left: Infinity }), RangeError);
  });
  it("gives drag feedback without allowing a model to escape its stage", () => {
    assert.equal(dragOffset(80), 20);
    assert.equal(dragOffset(-80), -20);
    assert.equal(dragOffset(1000), 60);
    assert.equal(dragOffset(-1000), -60);
    assert.throws(() => dragOffset(Infinity), RangeError);
  });
});

//--- package.json
{
  "name": "dastoor-by-tk-local-demo",
  "version": "1.0.0",
  "private": true,
  "description": "A dependency-free, local-only fashion storefront demonstration.",
  "type": "module",
  "engines": {
    "node": ">=20"
  },
  "scripts": {
    "start": "node server.mjs",
    "dev": "node --watch server.mjs",
    "test": "node --test",
    "check": "node scripts/check.mjs"
  }
}


//---demo/readme.md
# Dastoor by TK - Runnable Local Demo

An original, responsive fashion-store sample inspired by the visual direction in the parent blueprint. Everything required to run it is in this directory.

**This is a storefront prototype with browser-local simulation, not the production store described by the blueprint.** No real payments, customer accounts, database, email, shipments, or authenticated admin are connected.

## Start

Requires Node.js 20 or newer. There are **no third-party JavaScript dependencies and no install step**. The open-source font assets and their licences are bundled locally.

From the original repository root, run:

```powershell
Set-Location .\website-blueprint\demo
npm start
```

Open **http://127.0.0.1:4173** in a modern browser. Keep that terminal running; press Ctrl+C to stop.

Alternatively, run `node server.mjs` from this directory. To choose another port in PowerShell:

```powershell
$env:PORT = "4174"
node server.mjs
```

Do not open `index.html` directly: browser ES modules need the local HTTP server. The server binds only to `127.0.0.1`, refuses non-local Host headers, and refuses a `NODE_ENV=production` launch.

## What to try

1. Use the featured-look arrows, colour selectors, keyboard arrows/Home/End, or a horizontal swipe/drag on the homepage. Move the pointer over the scene to explore its depth and lighting.
2. Open the collection; search, filter sizes/collections/in-stock items, sort, and paginate.
3. Open a product, inspect its illustration/detail view, choose a size, and optionally add a matching scarf.
4. Update the bag, refresh the page, and confirm the bag persists.
5. Choose **Explore demo checkout**. Try a declined result, then a successful result. The address is fixed fictional data; there are no card fields.
6. Open **Admin preview**. View the order, simulate packing/shipping/refunding, or change sample prices and stock.
7. Try a sold-out product and its notification preview. Newsletter, contact, and stock-alert forms explicitly report that nothing is saved or sent.
8. Use **Reset demo** to restore the twelve original sample products and clear this demo's browser data.

## Screens and routes

| Route | Purpose |
|---|---|
| `/` | Editorial homepage, rotating product presentation, collection cards, featured grid, story, detail gallery, FAQ. |
| `/collections` | Search, collection/size/availability filters, sorting, and pagination. |
| `/products/terra-set` | Example product with size guide, gallery, quantity, accessory, and related pieces. |
| `/cart` | Persistent sample bag and authoritative-to-the-local-demo quotation. |
| `/checkout` | Explicit successful/declined checkout simulation and browser-local receipts. |
| `/admin` | Unauthenticated local-only preview of inventory, prices, orders, and fulfilment. |
| `/about`, `/contact`, `/faq` | Working informational and form-preview screens. |
| `/shipping`, `/returns`, `/privacy`, `/terms` | Clearly labelled sample policies and data-use explanations. |

## Where the data lives

The browser stores one key: `studio-store-demo-v1`. This historical key is intentionally unchanged so the Dastoor rebrand preserves existing bags, orders, and sample inventory edits. It contains the bag, sample inventory/price overrides, and the most recent 50 demo orders. All commerce data is fictional. Different origins, browsers, or profiles have separate data.

No application data is written to the server. Contact/newsletter/notification form values are neither stored nor sent. Fonts and illustrations load locally; no external font/image hosts, analytics, APIs, or payment services are contacted by the running demo.

Stock and order updates are saved together in a single localStorage write. Repeated order references are handled in the local model, and a declined order leaves the bag and stock unchanged. **localStorage is not a transactional database**: cross-tab changes are refreshed, but concurrent multi-user/cross-tab purchases are not a production-safe inventory system.

Storage errors are shown instead of reporting a successful change. If data is damaged, the warning offers an explicit reset; the application does not silently overwrite it.

Sample currency is USD. Demo delivery is $8 below $150 and free from $150; demo tax is $0. These are example settings, not advice about the real business.

## Project layout

```text
server.mjs                  Local-only Node HTTP server
public\index.html           Accessible application shell
public\styles.css           Original responsive design and reduced-motion styles
public\fonts                Self-hosted WOFF2 fonts and their SIL OFL licences
public\app.js               Navigation, dialogs, forms, carousel, and UI events
public\lib\catalog.js       Twelve fictional products and catalogue filtering
public\lib\art.js           Original SVG garment illustrations
public\lib\motion.js        Bounded carousel positions, pointer poses, and drag feedback
public\lib\commerce.js      Pure cart, quotation, inventory, and order model
public\lib\store.js         Validated browser-local persistence and error handling
public\lib\views.js         Storefront, product, checkout, admin, and content views
public\lib\utils.js         Escaping, currency formatting, and original outline icons
test                       Native Node unit, view-generation, persistence, HTTP tests
scripts\check.mjs           Dependency-free JavaScript syntax checking
```

## Checks

```powershell
npm run check
npm test
```

The tests cover the local commerce model, persistence failures, view generation, escaping, route delivery, and loopback/static-file boundaries. They do **not** replace rendered-browser, keyboard, screen-reader, or responsive visual review.

For a manual smoke check, use desktop and 390-pixel/320-pixel mobile viewports, navigate with Tab, open/close dialogs with Escape, and enable reduced-motion preferences. Complete both simulated checkout outcomes.

## Why this is not Next.js

The original implementation plan still targets Next.js/TypeScript/PostgreSQL for the complete store. Package-registry access failed in this environment. The owner explicitly approved a dependency-free demo instead, with everything contained in `website-blueprint`.

This sample uses native browser JavaScript, CSS, SVG, and Node's standard library so it can run immediately without downloading packages or creating accounts. It is not a silent change to the production architecture.

The owner also explicitly approved this demo directory inside the current repository. No Java API module, Maven file, existing API agent, or DynamoDB schema is involved.

## Assets and limitations

All garment illustrations, icons, copy, and brand styling in this sample were created for the demo. No reference-store assets were copied or hotlinked.

### Brand and navigation

The owner-supplied brand is **Dastoor by TK**. **Dastoor** is the dominant Viaoda Libre wordmark; **by TK** is its smaller Instrument Sans signature. Brand values are shared through `public\lib\catalog.js`. The header, footer, page titles, about/contact copy, favicon, and startup message use the new identity.

The wordmark scales up to 82px on desktop and stays prominent on smaller screens. Its hover/focus treatment uses a burgundy colour shift, soft halo, lifted lettering, and expanding signature rules. Desktop navigation scales from 18px to 22px and combines a tinted background, animated underline, revealing captions, and sliding arrows. Current sections remain highlighted, including when filters or browser history change.

The header switches to its larger, descriptive menu at 1240px to leave room for the oversized identity. Touch users do not need hover to see the menu descriptions. All links remain ordinary navigation links; keyboard focus gets the same visual treatment, the dialog controls expose their expanded state, and reduced-motion preferences suppress movement.

### Garment presentation and hover effects

The hero keeps all four illustrated looks in a persistent scene rather than replacing its artwork on every selection. Eased depth, position, scale, and opacity transitions move them between front, side, and back positions. Pointer movement adds a restrained camera tilt and light movement; dragging gives bounded feedback before snapping to the next look. Prices, links, counters, accessible labels, and colour-selector states update together.

The original illustrations include woven texture, directional fabric shading, fold highlights, and finer embroidered trim. These are still original SVG illustrations, not photographs.

The collection cards immediately below the promise strip zoom their artwork by 20% on hover/focus, with a pointer-following spotlight, a one-pass sheen, deeper shadows, raised captions, and burgundy highlights. Product cards also have a stronger 14% zoom and enhanced quick-add feedback. The outer link targets remain stationary while their artwork moves.

There is no automatic slide timer or continuous idle animation. Pointer work is coalesced to animation frames and cancelled on navigation, dialogs, blur, and motion-preference changes. Touch users can swipe or use the selectors; vertical scrolling and pinch zoom remain available. Reduced-motion mode removes parallax, zoom, shimmer, and the entrance effect while keeping slide selection and focus/colour feedback functional.

### Colour theme

The UI palette follows the reference storefront's public stylesheet, checked on 2026-12-29. This replaces the sample's earlier green-and-cream interface while preserving the original colours of the illustrated garments.

| Token | Colour | Role |
|---|---|---|
| `--paper` | `#ffffff` | Main page and dialog backgrounds. |
| `--ink` | `#161413` | Main text, announcement strip, primary buttons, and favicon. |
| `--mist` | `#f5f3ef` | Quiet section backgrounds, footer, cart summary, and admin panels. |
| `--rani` | `#7a1c2e` | Burgundy emphasis, hover states, bag counter, focus rings, and progress indicators. |
| `--soft` | `#5f5a56` | Supporting text. |
| `--stage-bg` | `#f1ece6` | Warm-neutral editorial and collection backdrops. |

The newsletter and selected states use a complementary pale burgundy wash. Product-specific hero backgrounds remain colourful, as they do on the reference site. Colours, contrast, and sizing are controlled in `public\styles.css`, not separately hardcoded across page templates.

### Typography

| Font | Usage | Bundled licence |
|---|---|---|
| Viaoda Libre, regular 400 | Display headings, wordmarks, product names, collection titles, editorial captions, and large mobile navigation. | `public\fonts\Viaoda-Libre-OFL.txt` |
| Instrument Sans, variable 400-700 | Body copy, navigation, labels, buttons, forms, prices, tables, and admin metrics. | `public\fonts\Instrument-Sans-OFL.txt` |

The Latin WOFF2 assets come from the official [Google Fonts CSS API](https://fonts.googleapis.com/css2?family=Instrument+Sans:wght@400..700&family=Viaoda+Libre&display=swap), retrieved on 2026-12-29: Viaoda Libre v20 and Instrument Sans v4. Copyright and licence texts are supplied from the [Viaoda Libre](https://github.com/google/fonts/blob/main/ofl/viaodalibre/OFL.txt) and [Instrument Sans](https://github.com/google/fonts/blob/main/ofl/instrumentsans/OFL.txt) directories of the Google Fonts repository.

The `--disp` and `--body` CSS tokens control font placement. Fonts are preloaded from the local server and use `font-display: swap` with system fallbacks; unsupported characters also fall back to the system stack. Viaoda Libre has only a regular face, so display text does not request synthetic bold or italic. Heading tracking and line heights leave space for its decorative letterforms; compact UI copy and numeric data stay in Instrument Sans.

The enlarged scale uses 17px-equivalent body copy, 16px primary controls, and a 12px-equivalent minimum for small UI text at the browser's default root size. Desktop hero headings grow to 108px, section headings to 76px, and product names to 28px. Mobile overrides retain readable type, let section headings stack above their links, and keep forms and dialogs within their available width.

The unauthenticated admin is deliberately a preview, not an access-control implementation. Prices, stock, orders, and their validation are under the browser user's control. The sample must not process actual commerce or store personal information.

Before a real launch, follow the parent blueprint: implement server-authoritative prices and stock, database transactions, approved administrator authentication, hosted payment sessions and signed webhooks, order access controls, email/worker integrations, real content, and deployment/acceptance gates.


  //--- server.mjs
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { dirname, extname, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { BRAND, PRODUCTS } from "./public/lib/catalog.js";

const publicRoot = resolve(dirname(fileURLToPath(import.meta.url)), "public");
const pages = new Set([
  "/", "/collections", "/cart", "/checkout", "/admin", "/about",
  "/contact", "/faq", "/shipping", "/returns", "/privacy", "/terms",
]);
const types = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8",
};
const headers = {
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "X-Robots-Tag": "noindex, nofollow",
  "Referrer-Policy": "no-referrer",
  "Content-Security-Policy": [
    "default-src 'self'", "script-src 'self'", "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:", "connect-src 'self'", "font-src 'self'",
    "base-uri 'self'", "form-action 'self'", "frame-ancestors 'none'",
  ].join("; "),
};

export function createDemoServer() {
  return createServer(async (request, response) => {
    const finish = (status, message) => {
      response.writeHead(status, { ...headers, "Content-Type": "text/plain; charset=utf-8" });
      response.end(request.method === "HEAD" ? undefined : message);
    };
    if (!/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(request.headers.host ?? "")) {
      return finish(403, "This demonstration is available on localhost only.");
    }
    if (!["GET", "HEAD"].includes(request.method)) {
      response.setHeader("Allow", "GET, HEAD");
      return finish(405, "This local demo has no server-side purchase or payment API.");
    }
    let pathname;
    try {
      pathname = decodeURIComponent(new URL(request.url, "http://localhost").pathname);
    } catch {
      return finish(400, "Invalid URL.");
    }
    if (pathname.includes("\0") || pathname.includes("\\") || pathname.split("/").includes("..")) {
      return finish(400, "Invalid path.");
    }
    const productMatch = pathname.match(/^\/products\/([^/]+)\/?$/);
    const knownProduct = productMatch && PRODUCTS.some((product) => product.slug === productMatch[1]);
    const pagePath = pathname.replace(/\/$/, "") || "/";
    const isPage = pages.has(pagePath) || productMatch;
    const file = isPage ? resolve(publicRoot, "index.html") : resolve(publicRoot, `.${pathname}`);
    if (!file.startsWith(`${publicRoot}${sep}`) || (!isPage && !types[extname(file)])) {
      return finish(404, "Not found.");
    }
    try {
      if (!(await stat(file)).isFile()) return finish(404, "Not found.");
      const content = await readFile(file);
      response.writeHead(productMatch && !knownProduct ? 404 : 200, {
        ...headers,
        "Content-Type": types[extname(file)],
        "Content-Length": content.length,
      });
      response.end(request.method === "HEAD" ? undefined : content);
    } catch (error) {
      if (error.code === "ENOENT" || error.code === "ENOTDIR") return finish(404, "Not found.");
      console.error("Unable to serve demo asset:", error.message);
      finish(500, "Unable to load this demo page.");
    }
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  if (process.env.NODE_ENV === "production") {
    console.error("This is a local preview, not a production storefront. Use a development environment.");
    process.exitCode = 1;
  } else {
    const port = Number(process.env.PORT || 4173);
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
      console.error("PORT must be an integer from 1 to 65535.");
      process.exitCode = 1;
    } else {
      const server = createDemoServer();
      server.on("error", (error) => {
        console.error(`Cannot start the demo: ${error.message}`);
        process.exitCode = 1;
      });
      server.listen(port, "127.0.0.1", () => {
        console.log(`${BRAND} demo: http://127.0.0.1:${port}`);
        console.log("Local browser data only. No real payments, accounts, or messages.");
        console.log("Press Ctrl+C to stop.");
      });
    }
  }
}
 //--- test/server.test.mjs
import { before, after, describe, it } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { get } from "node:http";
import { createDemoServer } from "../server.mjs";

let server;
let base;
before(async () => {
  server = createDemoServer();
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  base = `http://127.0.0.1:${server.address().port}`;
});
after(async () => {
  server.closeAllConnections();
  await new Promise((resolve) => server.close(resolve));
});

describe("loopback-only static demo server", () => {
  it("serves the homepage and deep links with a non-indexable HTML shell", async () => {
    for (const path of ["/", "/collections?size=S", "/products/terra-set", "/cart", "/checkout", "/admin", "/about", "/contact", "/faq", "/privacy"]) {
      const response = await fetch(`${base}${path}`);
      assert.equal(response.status, 200, path);
      assert.match(response.headers.get("content-type"), /text\/html/);
      assert.match(response.headers.get("x-robots-tag"), /noindex/);
      assert.match(await response.text(), /Dastoor by TK/);
    }
  });
  it("serves every application module and stylesheet with the right content type", async () => {
    for (const path of ["/app.js", "/lib/catalog.js", "/lib/commerce.js", "/lib/store.js", "/lib/views.js", "/lib/art.js", "/lib/motion.js", "/lib/utils.js", "/styles.css", "/favicon.svg"]) {
      const response = await fetch(`${base}${path}`);
      assert.equal(response.status, 200, path);
      assert.ok(Number(response.headers.get("content-length")) > 0);
      assert.equal(response.headers.get("x-content-type-options"), "nosniff");
    }
  });
  it("serves both self-hosted fonts with WOFF2 content types and their licences", async () => {
    for (const [font, license] of [
      ["viaoda-libre-latin.woff2", "Viaoda-Libre-OFL.txt"],
      ["instrument-sans-latin.woff2", "Instrument-Sans-OFL.txt"],
    ]) {
      const response = await fetch(`${base}/fonts/${font}`);
      assert.equal(response.status, 200, font);
      assert.equal(response.headers.get("content-type"), "font/woff2");
      const bytes = Buffer.from(await response.arrayBuffer());
      assert.equal(bytes.subarray(0, 4).toString("ascii"), "wOF2");
      assert.ok(bytes.length > 1000);
      assert.equal(bytes.readUInt32BE(8), bytes.length, "The font download must be complete.");
      const licenseResponse = await fetch(`${base}/fonts/${license}`);
      assert.equal(licenseResponse.status, 200, license);
      assert.match(await licenseResponse.text(), /SIL OPEN FONT LICENSE Version 1\.1/);
    }
  });
  it("preloads local fonts and maps display and UI typography without external requests", async () => {
    const html = await (await fetch(base)).text();
    for (const font of ["viaoda-libre-latin.woff2", "instrument-sans-latin.woff2"]) {
      assert.ok(html.includes(`rel="preload" href="/fonts/${font}" as="font" type="font/woff2" crossorigin`));
    }
    const css = await (await fetch(`${base}/styles.css`)).text();
    assert.match(css, /--disp:\s*"Viaoda Libre"/);
    assert.match(css, /--body:\s*"Instrument Sans"/);
    assert.match(css, /font-weight:\s*400 700/);
    assert.equal((css.match(/font-display:\s*swap/g) || []).length, 2);
    assert.match(css, /h1, h2, h3\s*\{[^}]*font-family:\s*var\(--disp\)/);
    assert.match(css, /body\s*\{[^}]*var\(--body\)/);
    assert.match(css, /\.stat strong\s*\{[^}]*var\(--body\)/);
    assert.doesNotMatch(css, /@import|url\(["']?https?:|var\(--(?:serif|sans)\)/);
  });
  it("serves the reference-inspired palette and a larger readable type scale", async () => {
    const css = await (await fetch(`${base}/styles.css`)).text();
    const root = css.match(/:root\s*\{([^}]+)\}/)[1];
    const tokens = Object.fromEntries([...root.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map((match) => [match[1], match[2].trim()]));
    assert.equal(tokens["--paper"], "#fff");
    assert.equal(tokens["--ink"], "#161413");
    assert.equal(tokens["--mist"], "#f5f3ef");
    assert.equal(tokens["--rani"], "#7a1c2e");
    assert.equal(tokens["--soft"], "#5f5a56");
    assert.equal(tokens["--stage-bg"], "#f1ece6");
    assert.ok(parseFloat(tokens["--text-body"]) * 16 >= 17, "Body copy is at least 17px at the default root size.");
    assert.ok(parseFloat(tokens["--text-xs"]) * 16 >= 12, "Small UI text is at least 12px at the default root size.");
    assert.match(css, /\.hero h1\s*\{[^}]*clamp\(56px,\s*7\.2vw,\s*108px\)/);
    assert.match(css, /\.section-heading h2\s*\{[^}]*clamp\(42px,\s*5\.3vw,\s*76px\)/);
    assert.match(css, /\.button\s*\{[^}]*background:\s*var\(--ink\)/);
    assert.match(css, /\.bag-count\s*\{[^}]*background:\s*var\(--rani\)/);
    assert.match(css, /\.footer\s*\{[^}]*background:\s*var\(--mist\)/);
    assert.doesNotMatch(css, /var\(--green\)|#293e32|#edf0e5|font-size:\s*(?:[0-9]|1[01])px/);
    const luminance = (hex) => {
      const channels = hex.length === 4 ? [...hex.slice(1)].map((value) => value.repeat(2)) : hex.slice(1).match(/.{2}/g);
      return channels.map((value) => {
        const channel = parseInt(value, 16) / 255;
        return channel <= .04045 ? channel / 12.92 : ((channel + .055) / 1.055) ** 2.4;
      }).reduce((sum, value, index) => sum + value * [.2126, .7152, .0722][index], 0);
    };
    for (const text of ["--ink", "--soft", "--rani"]) {
      for (const surface of ["--paper", "--mist", "--accent-wash"]) {
        const light = luminance(tokens[surface]);
        const dark = luminance(tokens[text]);
        assert.ok((Math.max(light, dark) + .05) / (Math.min(light, dark) + .05) >= 4.5, `${text} must remain readable on ${surface}.`);
      }
    }
    const html = await (await fetch(base)).text();
    assert.match(html, /name="theme-color" content="#ffffff"/);
    const favicon = await (await fetch(`${base}/favicon.svg`)).text();
    assert.match(favicon, /fill="#161413"/);
  });
  it("serves Dastoor branding and interactive, keyboard-aware navigation styling", async () => {
    const html = await (await fetch(base)).text();
    assert.match(html, /<title>Dastoor by TK \| Beautifully everyday<\/title>/);
    assert.doesNotMatch(html, /Studio Store|STUDIO STORE/);
    const favicon = await (await fetch(`${base}/favicon.svg`)).text();
    assert.match(favicon, /<title>Dastoor by TK<\/title>/);
    const css = await (await fetch(`${base}/styles.css`)).text();
    assert.match(css, /a\.wordmark\s*\{[^}]*clamp\(56px,\s*5\.2vw,\s*82px\)/);
    assert.match(css, /\.header-nav\s*\{[^}]*clamp\(18px,\s*1\.4vw,\s*22px\)/);
    assert.match(css, /\.wordmark__signature\s*\{[^}]*var\(--body\)/);
    assert.match(css, /\.nav-link:is\(:hover,\s*:focus-visible,\s*\.is-active\)::after/);
    assert.match(css, /\.nav-link__hint\s*\{[^}]*transition:/);
    assert.match(css, /\.menu-dialog \.dialog-top\s*\{[^}]*position:\s*sticky/);
    assert.match(css, /@media\s*\(prefers-reduced-motion:\s*reduce\)[\s\S]*\.wordmark \.wordmark__name[\s\S]*transform:\s*none !important/);
  });
  it("ships layered scene transitions and stronger hover zoom with motion-reduction support", async () => {
    const css = await (await fetch(`${base}/styles.css`)).text();
    assert.match(css, /\.stage-world\s*\{[^}]*transform-style:\s*preserve-3d/);
    assert.match(css, /\.stage-figure\s*\{[^}]*transition:\s*transform 1s/);
    assert.match(css, /\.stage-figure\[data-slot="front"\]\s*\{[^}]*--look-scale:\s*1\.1/);
    assert.match(css, /\.collection-tile:is\(:hover,\s*:focus-visible,\s*:active\) \.collection-art\s*\{[^}]*scale\(1\.2\)/);
    assert.match(css, /\.product-card:is\(:hover,\s*:focus-within\) \.product-picture \.garment-art\s*\{[^}]*scale\(1\.14\)/);
    assert.match(css, /touch-action:\s*pan-y pinch-zoom/);
    assert.match(css, /var\(--pointer-x/);
    const reduced = css.slice(css.lastIndexOf("@media (prefers-reduced-motion: reduce)"));
    assert.match(reduced, /\.stage-world\s*\{\s*animation:\s*none/);
    assert.match(reduced, /\.collection-tile::after\s*\{\s*display:\s*none/);
    assert.doesNotMatch(reduced, /\.stage-figure/, "Reduced motion must preserve the slide positions.");
  });
  it("returns 404 for missing products, pages, and private project files", async () => {
    for (const path of ["/products/nonexistent", "/not-a-page", "/server.mjs", "/package.json", "/.env", "/%2e%2e/server.mjs"]) {
      assert.equal((await fetch(`${base}${path}`)).status, 404, path);
    }
  });
  it("rejects malformed and backslash paths", async () => {
    assert.equal((await fetch(`${base}/%FF`)).status, 400);
    assert.equal((await fetch(`${base}/lib%5Ccatalog.js`)).status, 400);
  });
  it("rejects non-loopback Host headers and unsupported methods", async () => {
    const status = await new Promise((resolve, reject) => {
      get(base, { headers: { Host: "example.com" } }, (response) => {
        response.resume();
        resolve(response.statusCode);
      }).on("error", reject);
    });
    assert.equal(status, 403);
    const response = await fetch(`${base}/checkout`, { method: "POST" });
    assert.equal(response.status, 405);
    assert.equal(response.headers.get("allow"), "GET, HEAD");
  });
  it("supports HEAD without sending a body", async () => {
    const response = await fetch(base, { method: "HEAD" });
    assert.equal(response.status, 200);
    assert.equal(await response.text(), "");
    assert.ok(Number(response.headers.get("content-length")) > 0);
  });
});


//--- public/lib/store.js
import { DemoError, applyAction, initialState, validateSavedState } from "./commerce.js";

export const STORAGE_KEY = "studio-store-demo-v1";

export function createStore(storage) {
  let state = initialState();
  let warning = "";
  const listeners = new Set();
  function read() {
    const saved = storage.getItem(STORAGE_KEY);
    if (!saved) return initialState();
    if (saved.length > 250000) throw new DemoError("Saved demo data is too large. Reset this demo to recover.");
    return validateSavedState(JSON.parse(saved));
  }
  function reportReadError(error) {
    warning = `Browser data could not be loaded: ${error.message} Use Reset demo to recover.`;
  }
  try { state = read(); } catch (error) { reportReadError(error); }
  const publish = () => listeners.forEach((listener) => listener(state));
  return {
    getState: () => state,
    getWarning: () => warning,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    dispatch(action) {
      let current;
      try { current = read(); } catch (error) {
        reportReadError(error);
        publish();
        throw new DemoError(warning);
      }
      const result = applyAction(current, action);
      const encoded = JSON.stringify(result.state);
      if (encoded.length > 250000) throw new DemoError("This browser's demo history is full. Reset the demo before adding more sample data.");
      try { storage.setItem(STORAGE_KEY, encoded); } catch (error) {
        throw new DemoError(`Your browser could not save this change (${error.message}). Nothing was changed. Enable local storage or reset the demo.`);
      }
      state = result.state;
      warning = "";
      publish();
      return result.result;
    },
    refresh() {
      try {
        state = read();
        warning = "";
      } catch (error) { reportReadError(error); }
      publish();
    },
    reset() {
      try { storage.removeItem(STORAGE_KEY); } catch (error) {
        throw new DemoError(`Could not reset browser data: ${error.message}`);
      }
      state = initialState();
      warning = "";
      publish();
    },
  };
}
//---- test/store.test.mjs
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { createStore, STORAGE_KEY } from "../public/lib/store.js";

function memoryStorage() {
  const values = new Map();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key),
  };
}
const add = { type: "cart/add", productId: "terra-set", size: "S", quantity: 1 };

describe("browser-local persistence", () => {
  it("retains the historical namespace so the Dastoor rename preserves existing carts", () => {
    assert.equal(STORAGE_KEY, "studio-store-demo-v1");
    const storage = memoryStorage();
    storage.setItem("studio-store-demo-v1", JSON.stringify({
      version: 1, cart: [{ productId: "terra-set", size: "S", quantity: 2 }], orders: [], overrides: {},
    }));
    assert.equal(createStore(storage).getState().cart[0].quantity, 2);
  });
  it("persists across store instances and notifies subscribers only after a save", () => {
    const storage = memoryStorage();
    const first = createStore(storage);
    let notifications = 0;
    first.subscribe(() => { notifications++; });
    first.dispatch(add);
    assert.equal(notifications, 1);
    assert.equal(createStore(storage).getState().cart[0].quantity, 1);
  });
  it("reads the latest stored state before a second instance changes the cart", () => {
    const storage = memoryStorage();
    const first = createStore(storage);
    const second = createStore(storage);
    first.dispatch(add);
    second.dispatch(add);
    first.refresh();
    assert.equal(first.getState().cart[0].quantity, 2);
  });
  it("surfaces corrupt data, refuses mutations, and supports an explicit scoped reset", () => {
    const storage = memoryStorage();
    storage.setItem(STORAGE_KEY, "{bad-json");
    storage.setItem("another-application", "keep");
    const store = createStore(storage);
    assert.match(store.getWarning(), /could not be loaded/i);
    assert.throws(() => store.dispatch(add), /Reset demo/);
    store.reset();
    assert.equal(store.getWarning(), "");
    assert.equal(storage.getItem("another-application"), "keep");
    assert.equal(storage.getItem(STORAGE_KEY), null);
    store.dispatch(add);
    assert.equal(store.getState().cart.length, 1);
  });
  it("does not publish or mutate state when storage cannot accept a write", () => {
    const storage = memoryStorage();
    const store = createStore(storage);
    let notifications = 0;
    store.subscribe(() => { notifications++; });
    storage.setItem = () => { throw new Error("Quota exceeded"); };
    assert.throws(() => store.dispatch(add), /Nothing was changed/);
    assert.equal(store.getState().cart.length, 0);
    assert.equal(notifications, 0);
  });
  it("reports disabled storage and reset failures", () => {
    const storage = {
      getItem() { throw new Error("Storage disabled"); },
      removeItem() { throw new Error("Storage disabled"); },
    };
    const store = createStore(storage);
    assert.match(store.getWarning(), /Storage disabled/);
    assert.throws(() => store.reset(), /Could not reset/);
  });
  it("unsubscribes listeners", () => {
    const store = createStore(memoryStorage());
    let count = 0;
    const unsubscribe = store.subscribe(() => count++);
    unsubscribe();
    store.dispatch(add);
    assert.equal(count, 0);
  });
});


//-----public/style.css
@charset "UTF-8";

@font-face {
  font-family: "Viaoda Libre";
  src: url("/fonts/viaoda-libre-latin.woff2") format("woff2");
  font-style: normal;
  font-weight: 400;
  font-display: swap;
}

@font-face {
  font-family: "Instrument Sans";
  src: url("/fonts/instrument-sans-latin.woff2") format("woff2");
  font-style: normal;
  font-weight: 400 700;
  font-display: swap;
}

:root {
  --paper: #fff;
  --white: #fff;
  --ink: #161413;
  --mist: #f5f3ef;
  --soft: #5f5a56;
  --muted: var(--soft);
  --rani: #7a1c2e;
  --accent: var(--rani);
  --accent-wash: #f7eef1;
  --line: rgba(22, 20, 19, .16);
  --line-strong: rgba(22, 20, 19, .5);
  --stage-bg: #f1ece6;
  --overlay: rgba(255, 255, 255, .94);
  --shadow: rgba(22, 20, 19, .08);
  --danger: #9b2c2c;
  --disp: "Viaoda Libre", "Iowan Old Style", Palatino, serif;
  --body: "Instrument Sans", system-ui, -apple-system, "Segoe UI", sans-serif;
  --display-tracking: -.015em;
  --text-xs: .75rem;
  --text-sm: .875rem;
  --text-base: 1rem;
  --text-body: 1.0625rem;
  --text-lg: 1.125rem;
  --pad: clamp(20px, 3.4vw, 56px);
  --gap: clamp(56px, 7vw, 112px);
  --ease: cubic-bezier(.2, .8, .2, 1);
}
* { box-sizing: border-box; }
html { scroll-behavior: smooth; scroll-padding-top: 32px; }
body { margin: 0; background: var(--paper); color: var(--ink); font: 400 var(--text-body)/1.65 var(--body); font-synthesis: none; -webkit-font-smoothing: antialiased; }
body.dialog-open { overflow: hidden; }
button, input, select, textarea { font: inherit; color: inherit; }
button, a, input, select, textarea { -webkit-tap-highlight-color: transparent; }
button { cursor: pointer; }
button:disabled { cursor: not-allowed; opacity: .5; }
button { border: 0; }
a { color: inherit; text-decoration: none; }
button, input, select, textarea { border-radius: 0; }
a, button { touch-action: manipulation; }
img, svg { max-width: 100%; }
h1, h2, h3, h4, p, figure { margin: 0; }
h1, h2, h3 { font-family: var(--disp); font-weight: 400; text-wrap: balance; overflow-wrap: break-word; }
h1 em, h2 em, h3 em { font-style: normal; }
fieldset { border: 0; padding: 0; margin: 0; min-width: 0; }
legend { padding: 0; }
summary { cursor: pointer; }
[hidden] { display: none !important; }
:focus-visible { outline: 2px solid var(--rani); outline-offset: 5px; }
.shell { max-width: 1512px; margin-inline: auto; padding-inline: var(--pad); }
.icon { width: 21px; height: 21px; flex-shrink: 0; vertical-align: middle; }
.icon-button { width: 44px; height: 44px; flex-shrink: 0; display: inline-grid; place-items: center; background: transparent; border-radius: 50%; }
.icon-button:hover { background: var(--mist); }
.button { display: inline-flex; align-items: center; justify-content: center; gap: 12px; min-height: 54px; padding: 13px 27px; background: var(--ink); color: var(--white); border-radius: 30px; font-size: var(--text-base); font-weight: 600; line-height: 1.4; transition: transform .3s var(--ease), background .3s, color .3s, border-color .3s, box-shadow .3s; }
.button:not(:disabled):is(:hover, :focus-visible) { background: var(--rani); transform: translateY(-3px); box-shadow: 0 10px 25px var(--shadow); }
.button:not(:disabled):active { transform: translateY(0) scale(.98); box-shadow: none; }
.button > .icon { transition: transform .35s var(--ease); }
.button:not(:disabled):is(:hover, :focus-visible) > .icon { transform: translateX(4px); }
.button.outline { color: var(--ink); background: transparent; border: 1px solid var(--line-strong); }
.button.outline:not(:disabled):is(:hover, :focus-visible) { background: var(--accent-wash); border-color: var(--rani); color: var(--rani); }
.button.light { color: var(--ink); background: var(--white); }
.button.light:not(:disabled):is(:hover, :focus-visible) { color: var(--white); background: var(--rani); }
.button.small { min-height: 44px; font-size: var(--text-sm); padding: 10px 20px; }
.button.wide { width: 100%; }
.text-link { min-height: 44px; display: inline-flex; gap: 12px; align-items: center; border-bottom: 1px solid var(--ink); font-weight: 500; font-size: var(--text-base); background: none; padding: 0; transition: color .25s, border-color .25s; }
.text-link > .icon { transition: transform .3s var(--ease); }
.text-link:is(:hover, :focus-visible) { color: var(--rani); border-color: var(--rani); }
.text-link:is(:hover, :focus-visible) > .icon { transform: translateX(5px); }
.eyebrow { font-family: var(--body); font-size: var(--text-xs); letter-spacing: 2.4px; text-transform: uppercase; font-weight: 600; display: block; }
.muted { color: var(--muted); }
.section { padding-block: var(--gap); }
.section-heading { display: flex; justify-content: space-between; align-items: end; gap: 24px; margin-bottom: 34px; }
.section-heading h2 { font-size: clamp(42px, 5.3vw, 76px); line-height: 1.12; letter-spacing: var(--display-tracking); margin-top: 12px; }
.section-heading p { max-width: 350px; color: var(--muted); font-size: var(--text-base); }
.pill { display: inline-flex; align-items: center; min-height: 29px; padding: 4px 11px; border-radius: 20px; font-size: var(--text-xs); font-weight: 600; letter-spacing: .7px; text-transform: uppercase; background: var(--white); }
.skip-link { position: fixed; left: 16px; top: -100px; z-index: 200; padding: 12px 20px; background: var(--white); border: 2px solid var(--ink); }
.skip-link:focus { top: 12px; }
.sr-only { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; clip: rect(0, 0, 0, 0); overflow: hidden; white-space: nowrap; }

.announcement { background: var(--ink); color: var(--paper); padding: 11px var(--pad); font-size: var(--text-xs); letter-spacing: .4px; display: flex; justify-content: space-between; align-items: center; gap: 20px; }
.announcement a { text-decoration: underline; text-underline-offset: 3px; }
.announcement .demo-label { display: flex; align-items: center; gap: 8px; white-space: nowrap; }
.demo-dot { display: inline-block; width: 5px; height: 5px; border-radius: 50%; background: var(--paper); opacity: .75; }
.header-bar { min-height: 148px; display: grid; grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr); align-items: center; border-bottom: 1px solid var(--line); }
.header-nav { display: flex; align-items: center; gap: 6px; min-width: 0; font-size: clamp(18px, 1.4vw, 22px); }
.nav-link { position: relative; isolation: isolate; display: inline-flex; flex-direction: column; align-items: flex-start; justify-content: center; gap: 2px; min-height: 70px; padding: 10px 32px 10px 14px; border: 1px solid transparent; border-radius: 10px; color: var(--ink); font-weight: 500; line-height: 1.3; transition: color .25s, border-color .3s, box-shadow .35s var(--ease); }
.nav-link::before { content: ""; position: absolute; inset: 0; z-index: -1; border-radius: inherit; background: linear-gradient(120deg, var(--accent-wash), var(--paper)); opacity: 0; transform: scale(.93); transform-origin: center bottom; transition: transform .4s var(--ease), opacity .3s; pointer-events: none; }
.nav-link::after { content: ""; position: absolute; left: 14px; right: 28px; bottom: 7px; height: 2px; background: linear-gradient(90deg, var(--rani), var(--soft)); transform: scaleX(0); transform-origin: left; transition: transform .4s var(--ease); pointer-events: none; }
.nav-link__label { white-space: nowrap; transform: translateY(7px); transition: transform .35s var(--ease); }
.nav-link__hint { display: block; font: 400 var(--text-xs)/1.3 var(--body); letter-spacing: .015em; color: var(--soft); opacity: 0; transform: translateY(4px); white-space: nowrap; transition: opacity .25s, transform .35s var(--ease); }
.nav-link .nav-link__icon { position: absolute; right: 10px; top: 18px; width: 17px; height: 17px; color: var(--rani); opacity: 0; transform: translateX(-7px) rotate(-35deg); transition: transform .4s var(--ease), opacity .25s; }
.nav-link:is(:hover, :focus-visible, .is-active) { color: var(--rani); border-color: var(--line); box-shadow: 0 8px 25px var(--shadow); }
.nav-link:is(:hover, :focus-visible, .is-active)::before { opacity: 1; transform: scale(1); }
.nav-link:is(:hover, :focus-visible, .is-active)::after { transform: scaleX(1); }
.nav-link:is(:hover, :focus-visible, .is-active) .nav-link__label { transform: translateY(0); }
.nav-link:is(:hover, :focus-visible, .is-active) .nav-link__hint { opacity: 1; transform: translateY(0); }
.nav-link:is(:hover, :focus-visible, .is-active) .nav-link__icon { opacity: 1; transform: translateX(0) rotate(0); }
.nav-link:active { box-shadow: none; }
a.wordmark { position: relative; isolation: isolate; display: inline-flex; flex-direction: column; align-items: center; justify-content: center; justify-self: center; gap: 9px; padding: 12px 14px; border-radius: 8px; font: 400 clamp(56px, 5.2vw, 82px)/.98 var(--disp); letter-spacing: -.025em; color: var(--ink); }
.wordmark::before { content: ""; position: absolute; inset: 4px -12px; z-index: -1; border-radius: 50%; background: radial-gradient(ellipse, var(--accent-wash), transparent 72%); opacity: 0; transform: scale(.8); transition: opacity .4s, transform .5s var(--ease); pointer-events: none; }
.wordmark__name { display: block; white-space: nowrap; font-kerning: normal; transition: color .35s, transform .45s var(--ease), text-shadow .45s; }
.wordmark__signature { display: inline-flex; align-items: center; justify-content: center; gap: 8px; font: 500 13px/1.2 var(--body); letter-spacing: .16em; color: var(--soft); }
.wordmark__signature strong { font-weight: 600; color: var(--rani); }
.wordmark__signature::before, .wordmark__signature::after { content: ""; width: 21px; height: 1px; background: var(--rani); opacity: .45; transform: scaleX(.7); transition: transform .45s var(--ease), opacity .35s; }
.wordmark__signature::before { transform-origin: right; }
.wordmark__signature::after { transform-origin: left; }
.wordmark:is(:hover, :focus-visible)::before { opacity: 1; transform: scale(1.1); }
.wordmark:is(:hover, :focus-visible) .wordmark__name { color: var(--rani); transform: translateY(-2px); text-shadow: 0 8px 24px var(--shadow); }
.wordmark:is(:hover, :focus-visible) .wordmark__signature::before, .wordmark:is(:hover, :focus-visible) .wordmark__signature::after { opacity: 1; transform: scaleX(1.15); }
.header-actions { display: flex; align-items: center; justify-content: flex-end; gap: 13px; }
.header-actions .icon-button, .mobile-menu-trigger { border: 1px solid transparent; transition: background .25s, border-color .25s, color .25s, box-shadow .3s; }
.header-actions .icon, .mobile-menu-trigger .icon { transition: transform .35s var(--ease); }
.header-actions .icon-button:is(:hover, :focus-visible, [aria-expanded="true"]), .mobile-menu-trigger:is(:hover, :focus-visible, [aria-expanded="true"]) { background: var(--accent-wash); border-color: var(--line); color: var(--rani); box-shadow: 0 5px 15px var(--shadow); }
.header-actions .icon-button:is(:hover, :focus-visible) .icon, .mobile-menu-trigger:is(:hover, :focus-visible) .icon { transform: rotate(-8deg) scale(1.08); }
.bag-trigger { display: flex; align-items: center; gap: 10px; min-height: 48px; padding: 8px 12px; border: 1px solid transparent; border-radius: 28px; background: transparent; font-size: var(--text-lg); transition: background .25s, border-color .25s, color .25s, box-shadow .3s; }
.bag-trigger:is(:hover, :focus-visible, [aria-expanded="true"]) { background: var(--accent-wash); border-color: var(--line); color: var(--rani); box-shadow: 0 5px 15px var(--shadow); }
.bag-count { display: inline-grid; place-items: center; font-size: var(--text-xs); background: var(--rani); color: var(--white); min-width: 24px; height: 24px; border-radius: 50%; transition: transform .3s var(--ease); }
.bag-trigger:is(:hover, :focus-visible) .bag-count { transform: scale(1.1); }
.mobile-menu-trigger { display: none; }
.storage-warning { padding: 16px var(--pad); background: var(--accent-wash); color: var(--rani); }

.hero { display: grid; grid-template-columns: .95fr 1.2fr; min-height: 680px; position: relative; overflow: hidden; }
.hero-copy { display: flex; flex-direction: column; justify-content: center; min-width: 0; padding: 48px 0 72px; z-index: 2; }
.hero-copy .eyebrow { display: flex; align-items: center; gap: 16px; color: var(--accent); }
.hero-copy .eyebrow:before { content: ""; width: 32px; height: 1px; background: currentColor; }
.hero h1 { font-size: clamp(56px, 7.2vw, 108px); line-height: 1.06; letter-spacing: var(--display-tracking); margin-top: 27px; }
.hero h1 em { font-weight: 400; color: var(--rani); }
.hero-copy > p { margin-top: 28px; max-width: 390px; color: var(--muted); font-size: var(--text-lg); }
.hero-actions { display: flex; flex-wrap: wrap; gap: 19px 28px; align-items: center; margin-top: 31px; }
.hero-footnote { display: flex; align-items: center; gap: 9px; margin-top: 50px; color: var(--muted); font-size: var(--text-xs); letter-spacing: .3px; }
.hero-footnote .icon { width: 16px; height: 16px; }
.hero-stage { --floor-y: 529px; position: relative; isolation: isolate; min-width: 0; min-height: 722px; perspective: 1100px; perspective-origin: 50% 43%; touch-action: pan-y pinch-zoom; cursor: grab; }
.hero-stage.is-dragging { cursor: grabbing; }
.hero-stage:focus-visible { outline-offset: -7px; border-radius: 45%; }
.stage-background { position: absolute; z-index: 0; top: 54px; left: 8%; right: 5%; height: 510px; border-radius: 49% 49% 9% 9%; background: var(--stage-color, var(--stage-bg)); transition: background-color .9s var(--ease); pointer-events: none; }
.stage-background:before { content: ""; position: absolute; inset: -16px 16px 18px -17px; border: 1px solid var(--line); border-radius: 49% 49% 12% 12%; }
.stage-background:after { content: ""; position: absolute; inset: 0; background: radial-gradient(ellipse at var(--pointer-x, 32%) var(--pointer-y, 20%), rgba(255, 255, 255, .75), transparent 68%); border-radius: inherit; }
.stage-glow { position: absolute; z-index: 1; inset: 7% -5% 22%; background: radial-gradient(ellipse at var(--pointer-x, 50%) var(--pointer-y, 38%), var(--glow-color, var(--rani)), transparent 65%); opacity: .16; pointer-events: none; }
.stage-label { position: absolute; z-index: 4; top: 60px; right: -10px; writing-mode: vertical-rl; font-size: var(--text-xs); letter-spacing: 3px; text-transform: uppercase; color: var(--muted); pointer-events: none; }
.stage-number { position: absolute; z-index: 2; left: 12%; top: 80px; font: 400 69px/1 var(--disp); color: #fff8; pointer-events: none; }
.stage-world { position: absolute; inset: 0; z-index: 3; transform-style: preserve-3d; transform: translate3d(calc(var(--shift-x, 0px) * .6 + var(--drag-x, 0px)), calc(var(--shift-y, 0px) * .4), 0) rotateX(calc(var(--tilt-x, 0deg) * .6)) rotateY(calc(var(--tilt-y, 0deg) * .6)); transition: transform .6s var(--ease); animation: stage-reveal 1s var(--ease) both; pointer-events: none; user-select: none; }
.hero-stage.is-dragging .stage-world { transition: none; }
.stage-ring { position: absolute; top: calc(var(--floor-y) - 16px); left: 7%; width: 86%; height: 66px; border: 1px solid var(--line); border-radius: 50%; background: radial-gradient(ellipse, var(--overlay), transparent 70%); transform: rotateX(62deg); }
.stage-ring:after { content: ""; position: absolute; inset: 12px 24px; border: 1px solid rgba(255, 255, 255, .75); border-radius: inherit; }
.stage-figure { --look-x: 0%; --look-y: 0px; --look-z: 0px; --look-yaw: 0deg; --look-lean: 0deg; --look-scale: 1; position: absolute; width: 64%; height: 545px; left: 18%; top: 31px; transform-origin: 50% 92%; transform: translate3d(var(--look-x), var(--look-y), var(--look-z)) rotateY(var(--look-yaw)) rotateZ(var(--look-lean)) scale(var(--look-scale)); filter: drop-shadow(10px 18px 12px var(--shadow)); opacity: 0; transition: transform 1s var(--ease), opacity .65s ease, filter .8s ease; }
.stage-figure .garment-art { width: 100%; height: 100%; }
.stage-figure[data-slot="front"] { --look-z: 45px; --look-scale: 1.1; z-index: 4; opacity: 1; filter: drop-shadow(13px 25px 14px rgba(22, 20, 19, .16)); }
.stage-figure[data-slot="left"] { --look-x: -47%; --look-y: 18px; --look-z: -80px; --look-yaw: 18deg; --look-lean: -6deg; --look-scale: .79; z-index: 2; opacity: .64; }
.stage-figure[data-slot="right"] { --look-x: 47%; --look-y: 18px; --look-z: -80px; --look-yaw: -18deg; --look-lean: 6deg; --look-scale: .79; z-index: 2; opacity: .64; }
.stage-figure[data-slot="back"] { --look-y: 26px; --look-z: -220px; --look-scale: .65; z-index: 0; opacity: 0; }
.stage-ground { position: absolute; z-index: 2; top: var(--floor-y); left: 0; width: 100%; height: 28px; background: radial-gradient(ellipse, var(--shadow), transparent 67%); pointer-events: none; }
.hero-product-note { position: absolute; top: 442px; left: 3%; z-index: 6; padding: 16px 22px; border: 1px solid var(--paper); background: var(--overlay); border-radius: 3px; box-shadow: 0 12px 35px var(--shadow); transform: rotate(-4deg); cursor: auto; }
.hero-product-note .eyebrow { font-size: var(--text-xs); letter-spacing: 1.3px; }
.hero-product-note h3 { font-size: 34px; line-height: 1.1; margin-top: 2px; }
.hero-product-note p { font-size: var(--text-xs); color: var(--muted); margin-top: 4px; }
.hero-product-note a { display: flex; gap: 28px; align-items: center; }
.hero-product-note .icon { width: 16px; }
.hero-navigation { position: absolute; bottom: 18px; inset-inline: 0; z-index: 10; display: grid; justify-items: center; gap: 6px; cursor: auto; }
.hero-controls { display: flex; align-items: center; justify-content: center; gap: 20px; }
.hero-controls button { border: 1px solid var(--line-strong); transition: color .25s, background .25s, box-shadow .3s; }
.hero-controls button:is(:hover, :focus-visible) { background: var(--rani); border-color: var(--rani); color: var(--paper); box-shadow: 0 6px 18px var(--shadow); }
.hero-controls .previous .icon { transform: rotate(180deg); }
.hero-controls span { font-size: var(--text-xs); letter-spacing: 3px; }
.hero-look-picker { display: flex; justify-content: center; gap: 6px; }
.hero-look-button { display: grid; place-items: center; width: 44px; height: 44px; padding: 0; border: 1px solid transparent; border-radius: 50%; outline-offset: 2px; background: transparent; transition: border-color .3s, background .3s; }
.hero-look-button span { width: 22px; height: 22px; border-radius: 50%; background: var(--swatch); box-shadow: inset 0 0 0 1px var(--line); transition: transform .35s var(--ease), box-shadow .35s; }
.hero-look-button:is(:hover, :focus-visible, .is-active) { border-color: var(--rani); background: var(--paper); }
.hero-look-button:is(:hover, :focus-visible) span { transform: scale(1.14); box-shadow: 0 3px 9px var(--shadow); }
.hero-look-button.is-active span { box-shadow: 0 0 0 3px var(--paper), 0 0 0 4px var(--line); }
.stage-sticker { position: absolute; right: 1%; top: 98px; z-index: 5; width: 90px; height: 90px; display: grid; place-content: center; text-align: center; border: 1px solid var(--line-strong); border-radius: 50%; color: var(--rani); font: 400 20px/1.1 var(--disp); background: var(--overlay); transform: rotate(14deg); pointer-events: none; }
@keyframes stage-reveal { from { opacity: 0; translate: 0 20px; } to { opacity: 1; translate: 0 0; } }

.promise-strip { border-block: 1px solid var(--line); }
.promise-grid { display: grid; grid-template-columns: repeat(4, 1fr); padding-block: 21px; }
.promise { display: flex; justify-content: center; align-items: center; gap: 13px; padding: 0 16px; font-size: var(--text-sm); color: var(--soft); border-right: 1px solid var(--line); }
.promise:first-child { justify-content: flex-start; padding-left: 0; }
.promise:last-child { justify-content: flex-end; border: 0; padding-right: 0; }
.promise .icon { width: 19px; height: 19px; }
.collection-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 22px; }
.collection-tile { position: relative; isolation: isolate; aspect-ratio: 4/4.6; overflow: hidden; display: block; background: var(--tile-bg); transition: box-shadow .6s var(--ease); }
.collection-tile::before { content: ""; position: absolute; inset: 0; z-index: 0; background: radial-gradient(circle at var(--pointer-x, 50%) var(--pointer-y, 35%), rgba(255, 255, 255, .85), transparent 58%), linear-gradient(135deg, transparent 25%, var(--accent-wash)); opacity: .2; transition: opacity .6s; pointer-events: none; }
.collection-tile::after { content: ""; position: absolute; z-index: 3; top: -25%; left: -60%; width: 42%; height: 150%; background: linear-gradient(90deg, transparent, rgba(255, 255, 255, .32), transparent); opacity: 0; transform: translateX(0) skewX(-18deg); transition: transform 1s var(--ease), opacity .35s; pointer-events: none; }
.collection-art { position: absolute; inset: 0; z-index: 2; transform-origin: 60% 35%; transform: perspective(900px) translate3d(0, 0, 0) rotateX(0deg) rotateY(0deg) scale(1); transition: transform .9s var(--ease), filter .7s; pointer-events: none; }
.collection-tile .garment-art { position: absolute; top: -3%; height: 108%; width: 92%; right: -10%; }
.collection-tile:is(:hover, :focus-visible, :active) { box-shadow: 0 22px 55px var(--shadow), inset 0 0 0 1px var(--rani); }
.collection-tile:is(:hover, :focus-visible, :active)::before { opacity: 1; }
.collection-tile:is(:hover, :focus-visible)::after { opacity: 1; transform: translateX(420%) skewX(-18deg); }
.collection-tile:is(:hover, :focus-visible, :active) .collection-art { transform: perspective(900px) translate3d(var(--shift-x, 0px), var(--shift-y, 0px), 0) rotateX(var(--tilt-x, 0deg)) rotateY(var(--tilt-y, 0deg)) scale(1.2); filter: drop-shadow(0 18px 14px rgba(22, 20, 19, .16)); }
.collection-index { position: absolute; z-index: 1; font: 400 clamp(88px, 9vw, 160px)/1 var(--disp); top: 20px; left: 24px; color: #ffffff6b; transition: color .6s, transform .8s var(--ease), opacity .6s; }
.collection-tile:is(:hover, :focus-visible) .collection-index { color: var(--rani); opacity: .18; transform: translate(-8px, -8px) scale(1.04); }
.collection-caption { position: absolute; z-index: 4; bottom: 0; left: 0; right: 0; padding: 24px; background: linear-gradient(transparent, var(--tile-bg)); }
.collection-caption h3 { font-size: clamp(30px, 3.2vw, 46px); line-height: 1.12; letter-spacing: var(--display-tracking); transition: transform .6s var(--ease), color .4s; }
.collection-caption p { margin-top: 8px; font-size: var(--text-sm); max-width: calc(100% - 54px); transition: transform .6s var(--ease); }
.collection-tile:is(:hover, :focus-visible) .collection-caption h3 { color: var(--rani); transform: translateY(-8px); }
.collection-tile:is(:hover, :focus-visible) .collection-caption p { transform: translateY(-5px); }
.collection-caption .icon-button { position: absolute; bottom: 26px; right: 20px; background: var(--overlay); transition: background .4s, color .4s, transform .6s var(--ease), box-shadow .4s; }
.collection-caption .icon-button .icon { transform: rotate(-35deg); transition: transform .6s var(--ease); }
.collection-tile:is(:hover, :focus-visible) .collection-caption .icon-button { background: var(--rani); color: var(--paper); transform: translateY(-5px) scale(1.08); box-shadow: 0 6px 20px var(--shadow); }
.collection-tile:is(:hover, :focus-visible) .collection-caption .icon-button .icon { transform: rotate(0deg) translateX(2px); }
.featured-section { background: var(--mist); }
.tab-row { display: flex; gap: 7px; flex-wrap: wrap; margin-bottom: 30px; }
.tab { min-height: 44px; border: 1px solid var(--line-strong); background: transparent; border-radius: 25px; padding: 10px 20px; font-size: var(--text-sm); }
.tab.active { background: var(--ink); border-color: var(--ink); color: var(--white); }
.product-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 38px 22px; }
.product-card { min-width: 0; }
.product-picture { position: relative; isolation: isolate; aspect-ratio: 2/3; overflow: hidden; background: var(--product-bg); transition: box-shadow .6s; }
.product-picture > a { position: relative; z-index: 1; display: block; height: 100%; }
.product-picture::after { content: ""; position: absolute; z-index: 2; inset: 0; background: radial-gradient(circle at var(--pointer-x, 50%) var(--pointer-y, 30%), rgba(255, 255, 255, .28), transparent 63%); box-shadow: inset 0 0 0 1px var(--rani); opacity: 0; transition: opacity .5s; pointer-events: none; }
.product-picture .garment-art { height: 100%; width: 100%; display: block; transform-origin: 50% 33%; transform: perspective(800px) translate3d(0, 0, 0) rotateX(0deg) rotateY(0deg) scale(1); transition: transform .85s var(--ease); }
.product-card:is(:hover, :focus-within) .product-picture { box-shadow: 0 15px 35px var(--shadow); }
.product-card:is(:hover, :focus-within) .product-picture::after { opacity: 1; }
.product-card:is(:hover, :focus-within) .product-picture .garment-art { transform: perspective(800px) translate3d(calc(var(--shift-x, 0px) * .35), calc(var(--shift-y, 0px) * .35), 0) rotateX(calc(var(--tilt-x, 0deg) * .3)) rotateY(calc(var(--tilt-y, 0deg) * .3)) scale(1.14); }
.product-badge { position: absolute; z-index: 3; top: 12px; left: 12px; pointer-events: none; }
.product-badge.sold { background: var(--mist); color: var(--soft); }
.card-quick { position: absolute; z-index: 4; bottom: 13px; inset-inline: 13px; display: flex; align-items: center; justify-content: space-between; min-height: 46px; border-radius: 25px; padding: 11px 18px; background: var(--overlay); font-size: var(--text-sm); box-shadow: 0 3px 14px var(--shadow); opacity: 0; translate: 0 14px; pointer-events: none; transition: opacity .35s, translate .5s var(--ease), background .35s, color .35s; }
.card-quick .icon { width: 16px; height: 16px; transition: transform .5s var(--ease); }
.product-card:hover .card-quick, .product-card:focus-within .card-quick { opacity: 1; translate: 0; pointer-events: auto; }
.product-card:is(:hover, :focus-within) .card-quick:not(:disabled) { background: var(--rani); color: var(--paper); }
.product-card:is(:hover, :focus-within) .card-quick:not(:disabled) .icon { transform: rotate(90deg); }
.product-card.sold-out .product-picture .garment-art { opacity: .65; }
.product-caption { display: flex; justify-content: space-between; gap: 8px; padding-top: 15px; align-items: start; }
.product-caption > div, .cart-line-info, .quick-product > div, .footer-grid > div, .faq-section > div { min-width: 0; }
.product-caption h3 { font-size: 28px; letter-spacing: 0; line-height: 1.25; }
.product-caption h3 a { background: linear-gradient(var(--rani), var(--rani)) 0 100% / 0 1px no-repeat; transition: color .35s, background-size .6s var(--ease); }
.product-card:is(:hover, :focus-within) .product-caption h3 a { color: var(--rani); background-size: 100% 1px; }
.product-caption p { font-size: var(--text-xs); color: var(--muted); margin-top: 5px; }
.product-caption > span { font-size: var(--text-base); padding-top: 5px; white-space: nowrap; }
.colour-dot { display: inline-block; width: 9px; height: 9px; border-radius: 50%; background: var(--swatch); margin-right: 5px; box-shadow: inset 0 0 0 1px #0001; vertical-align: middle; }
.section-end { text-align: center; margin-top: 43px; }
.story-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8%; align-items: center; }
.story-art { position: relative; aspect-ratio: 1/1.12; background: var(--stage-bg); overflow: hidden; }
.story-art .garment-art { position: absolute; width: 88%; height: 105%; left: 6%; top: 1%; }
.story-art:before { content: ""; border: 1px solid #ffffffe0; position: absolute; inset: 25px; border-radius: 45% 45% 0 0; }
.story-art-caption { position: absolute; bottom: 24px; left: 24px; color: var(--rani); font: 400 30px/1.15 var(--disp); transform: rotate(-8deg); max-width: 160px; }
.story-copy { min-width: 0; }
.story-copy h2 { font-size: clamp(48px, 5.4vw, 80px); line-height: 1.1; letter-spacing: var(--display-tracking); margin: 20px 0 28px; }
.story-copy > p { font-size: var(--text-body); color: var(--muted); max-width: 430px; }
.story-points { margin-block: 30px; border-block: 1px solid var(--line); }
.story-point { display: flex; align-items: center; gap: 18px; padding-block: 17px; font-size: var(--text-sm); }
.story-point + .story-point { border-top: 1px solid var(--line); }
.story-point span { font-family: var(--disp); color: var(--accent); font-size: 24px; }
.detail-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; }
.detail-card { position: relative; aspect-ratio: 1; overflow: hidden; background: var(--product-bg); }
.detail-card .garment-art { display: block; height: 100%; width: 100%; transition: transform .5s; }
.detail-card:hover .garment-art { transform: scale(1.07); }
.detail-card span { position: absolute; bottom: 14px; left: 14px; background: var(--overlay); padding: 8px 13px; border-radius: 20px; font-size: var(--text-sm); }
.faq-section { display: grid; grid-template-columns: .8fr 1.2fr; gap: 10%; padding-block: 40px 80px; }
.faq-section h2 { font-size: 60px; line-height: 1.12; letter-spacing: var(--display-tracking); margin-top: 18px; }
.faq-section p { color: var(--muted); font-size: var(--text-base); margin-top: 20px; }
.accordion { border-top: 1px solid var(--line); }
.accordion details { border-bottom: 1px solid var(--line); }
.accordion summary { display: flex; justify-content: space-between; gap: 20px; padding-block: 22px; font-size: var(--text-base); list-style: none; }
.accordion summary::-webkit-details-marker { display: none; }
.accordion summary:after { content: "+"; font-size: 19px; line-height: 1; }
.accordion details[open] summary:after { content: "-"; }
.accordion details p { margin: 0; padding: 0 30px 24px 0; color: var(--muted); font-size: var(--text-base); }
.newsletter { background: var(--accent-wash); padding-block: 54px; }
.newsletter-inner { display: flex; align-items: center; justify-content: space-between; gap: 40px; }
.newsletter h2 { font-size: 54px; line-height: 1.12; letter-spacing: var(--display-tracking); }
.newsletter p { font-size: var(--text-base); margin-top: 12px; color: var(--soft); }
.newsletter-form { width: min(100%, 420px); }
.email-field { display: flex; gap: 12px; border-bottom: 1px solid var(--line-strong); }
.email-field input { flex: 1; background: transparent; border: 0; width: 0; outline-offset: -2px; min-height: 54px; font-size: var(--text-base); }
.newsletter-form small { display: block; color: var(--soft); font-size: var(--text-xs); margin-top: 12px; }
.footer { background: var(--mist); padding-block: 64px 24px; }
.footer-grid { display: grid; grid-template-columns: 2fr 1fr 1fr 1.2fr; gap: 32px; }
.footer-brand > p { max-width: 280px; font-size: var(--text-sm); color: var(--soft); margin-top: 20px; }
.footer-brand .wordmark { font-size: clamp(48px, 4.6vw, 68px); align-items: flex-start; padding: 0; }
.footer-links h3 { font-family: var(--body); font-size: var(--text-xs); font-weight: 600; text-transform: uppercase; letter-spacing: 1.5px; margin-bottom: 16px; }
.footer-links a { position: relative; display: block; width: fit-content; max-width: 100%; min-height: 44px; padding-block: 8px; font-size: var(--text-sm); transition: color .25s; }
.footer-links a::after { content: ""; position: absolute; bottom: 6px; left: 0; right: 0; height: 1px; background: var(--rani); transform: scaleX(0); transform-origin: left; transition: transform .35s var(--ease); }
.footer-links a:is(:hover, :focus-visible) { color: var(--rani); }
.footer-links a:is(:hover, :focus-visible)::after { transform: scaleX(1); }
.footer-links p { font-size: var(--text-sm); color: var(--muted); }
.footer-word { font: 400 clamp(80px, 25vw, 380px)/1.04 var(--disp); letter-spacing: -.025em; color: rgba(22, 20, 19, .12); text-align: center; white-space: nowrap; overflow: hidden; padding: 48px 0 25px; user-select: none; }
.footer-bottom { display: flex; flex-wrap: wrap; gap: 20px; justify-content: space-between; border-top: 1px solid var(--line); padding-top: 22px; font-size: var(--text-xs); color: var(--soft); }
.footer-bottom a { text-decoration: underline; text-underline-offset: 3px; }

.breadcrumbs { display: flex; flex-wrap: wrap; gap: 10px; font-size: var(--text-sm); color: var(--muted); margin-bottom: 28px; }
.breadcrumbs a:hover { text-decoration: underline; }
.page-top { padding-top: 35px; }
.page-heading { padding-block: 22px 35px; }
.page-heading h1 { font-size: clamp(50px, 6.5vw, 88px); line-height: 1.1; letter-spacing: var(--display-tracking); margin-top: 16px; }
.page-heading p { max-width: 600px; color: var(--muted); margin-top: 22px; font-size: var(--text-body); }
.catalog-controls { display: flex; flex-wrap: wrap; gap: 18px; align-items: end; border-block: 1px solid var(--line); padding-block: 22px; margin-block: 12px 32px; }
.field { display: flex; flex-direction: column; gap: 7px; min-width: 0; }
.field > span, .field > label { font-size: var(--text-xs); font-weight: 500; letter-spacing: .8px; }
.field input, .field select, .field textarea { background: var(--white); border: 1px solid var(--line-strong); padding: 13px 14px; min-height: 48px; font-size: var(--text-base); width: 100%; border-radius: 3px; }
.field textarea { resize: vertical; min-height: 140px; }
.field input:read-only { background: var(--mist); color: var(--soft); }
.search-field { flex: 1; min-width: 180px; }
.search-input { display: flex; border: 1px solid var(--line-strong); background: var(--white); border-radius: 3px; }
.search-input input { border: 0; background: transparent; min-width: 0; }
.search-input button { flex-shrink: 0; }
.catalog-select { min-width: 120px; }
.check-field { display: inline-flex; align-items: center; gap: 9px; font-size: var(--text-sm); min-height: 44px; }
input[type="checkbox"], input[type="radio"] { accent-color: var(--rani); width: 18px; height: 18px; flex-shrink: 0; }
.catalog-meta { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; font-size: var(--text-sm); color: var(--muted); margin-block: 0 24px; gap: 15px; }
.catalog-meta .text-link { font-size: var(--text-sm); min-height: 44px; }
.empty-state { padding: 80px 20px; text-align: center; grid-column: 1/-1; }
.empty-state .icon { width: 38px; height: 38px; margin-bottom: 20px; color: var(--rani); }
.empty-state h2 { font-size: 48px; letter-spacing: var(--display-tracking); line-height: 1.15; margin-bottom: 16px; }
.empty-state p { color: var(--muted); margin: 0 auto 28px; max-width: 430px; font-size: var(--text-base); }
.empty-state.compact { padding: 36px 15px; }
.empty-state.compact h2 { font-size: 34px; }

.product-layout { display: grid; grid-template-columns: minmax(0, 1.08fr) minmax(0, 1fr); gap: clamp(28px, 6vw, 96px); padding-bottom: 70px; align-items: start; }
.product-gallery { min-width: 0; }
.product-main-art { position: relative; aspect-ratio: 3/3.7; background: var(--product-bg); overflow: hidden; }
.product-main-art .garment-art { width: 100%; height: 100%; display: block; }
.zoom-trigger { position: absolute; right: 15px; bottom: 15px; background: var(--overlay); }
.gallery-thumbnails { display: grid; grid-template-columns: repeat(3, 72px); gap: 12px; margin-top: 15px; }
.gallery-thumbnail { aspect-ratio: 3/4; background: var(--product-bg); padding: 0; overflow: hidden; border: 1px solid transparent; }
.gallery-thumbnail.active { border-color: var(--ink); outline: 3px solid var(--paper); outline-offset: -4px; }
.gallery-thumbnail .garment-art { height: 100%; width: 100%; display: block; }
.product-info { padding-top: 14px; min-width: 0; }
.product-info h1 { font-size: clamp(50px, 5.4vw, 78px); line-height: 1.1; letter-spacing: var(--display-tracking); margin-top: 16px; }
.product-info .product-subtitle { color: var(--muted); font-size: var(--text-body); margin-top: 15px; }
.product-price { font-size: 28px; margin-block: 26px; padding-bottom: 25px; border-bottom: 1px solid var(--line); }
.product-price small { font-size: var(--text-xs); color: var(--muted); margin-left: 13px; display: inline-block; }
.product-price, .product-caption > span, .cart-line-heading > span, .subtotal-row, .summary-totals, .data-table, .quantity, .stat strong { font-variant-numeric: tabular-nums; }
.option-label { display: flex; justify-content: space-between; align-items: center; gap: 14px; font-size: var(--text-base); margin-top: 23px; }
.option-label .text-link { min-height: 44px; font-size: var(--text-sm); }
.product-colour { margin-top: 12px; display: flex; gap: 10px; align-items: center; font-size: var(--text-base); color: var(--muted); }
.product-colour .colour-dot { width: 24px; height: 24px; box-shadow: 0 0 0 3px var(--paper), 0 0 0 4px #aaa; margin: 4px 8px 4px 4px; }
.size-options { display: flex; flex-wrap: wrap; gap: 9px; margin-top: 13px; }
.size-option { position: relative; display: inline-flex; min-width: 51px; height: 47px; cursor: pointer; }
.size-option span { display: inline-grid; place-items: center; width: 100%; height: 100%; border: 1px solid var(--line-strong); padding: 0 13px; font-size: var(--text-sm); border-radius: 2px; }
.size-option input { position: absolute; opacity: 0; inset: 0; height: 100%; width: 100%; margin: 0; }
.size-option input:checked + span { border-color: var(--ink); background: var(--ink); color: var(--white); }
.size-option input:focus-visible + span { outline: 2px solid var(--rani); outline-offset: 3px; }
.size-option input:disabled + span { color: var(--soft); text-decoration: line-through; background: var(--mist); cursor: not-allowed; }
.size-feedback { font-size: var(--text-sm); color: var(--muted); min-height: 24px; margin-top: 11px; }
.accessory-option { margin-top: 19px; padding: 17px; background: var(--mist); font-size: var(--text-sm); display: flex; gap: 11px; align-items: center; }
.accessory-option input { flex-shrink: 0; }
.accessory-option small { display: block; color: var(--muted); font-size: var(--text-xs); margin-top: 5px; }
.purchase-row { display: flex; gap: 13px; margin-top: 23px; }
.purchase-row > .button { flex: 1; padding-inline: 20px; gap: 10px; }
.quantity { display: inline-flex; align-items: center; border: 1px solid var(--line-strong); border-radius: 28px; overflow: hidden; flex-shrink: 0; }
.quantity button { width: 40px; min-height: 44px; background: transparent; display: grid; place-items: center; }
.quantity .icon { width: 13px; height: 13px; }
.quantity input, .quantity output { border: 0; width: 30px; min-height: 44px; line-height: 44px; text-align: center; background: none; font-size: var(--text-base); appearance: textfield; -moz-appearance: textfield; }
.quantity input::-webkit-inner-spin-button { appearance: none; }
.purchase-note { display: flex; gap: 8px; align-items: center; justify-content: center; margin: 16px 0 27px; font-size: var(--text-xs); color: var(--muted); }
.purchase-note .icon { width: 13px; height: 13px; }
.product-info .accordion { margin-top: 28px; }
.product-perks { display: flex; justify-content: space-around; margin-top: 26px; gap: 14px; text-align: center; color: var(--muted); }
.product-perks > div { flex: 1; font-size: var(--text-xs); }
.product-perks .icon { display: block; margin: 0 auto 6px; width: 19px; height: 19px; }
.stock-notice { padding: 24px; background: var(--mist); margin-top: 22px; }
.stock-notice h3 { font-size: 34px; }
.stock-notice p { font-size: var(--text-base); color: var(--muted); margin: 12px 0 20px; }
.error-text { color: var(--danger); font-size: var(--text-sm); margin-top: 12px; }
.error-text:empty { display: none; }

dialog { color: var(--ink); border: 0; padding: 0; background: var(--paper); box-shadow: 0 20px 100px var(--shadow); }
dialog::backdrop { background: rgba(22, 20, 19, .5); backdrop-filter: blur(3px); }
dialog.drawer { margin: 0 0 0 auto; width: min(470px, 100%); max-width: 100%; height: 100dvh; max-height: 100dvh; }
.drawer-inner { height: 100%; display: flex; flex-direction: column; }
.dialog-top { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 22px 21px 18px 27px; border-bottom: 1px solid var(--line); }
.dialog-top h2 { font-size: 38px; min-width: 0; line-height: 1.15; letter-spacing: var(--display-tracking); }
.dialog-top h2 small { font: var(--text-sm) var(--body); color: var(--muted); margin-left: 8px; }
.drawer-body { flex: 1; min-height: 0; overflow-y: auto; padding: 0 27px 15px; }
.shipping-progress { padding: 20px 27px; font-size: var(--text-sm); color: var(--muted); }
.shipping-progress progress { display: block; height: 5px; width: 100%; margin-top: 12px; accent-color: var(--rani); border: 0; border-radius: 3px; overflow: hidden; background: var(--mist); }
progress::-webkit-progress-bar { background: var(--mist); }
progress::-webkit-progress-value { background: var(--rani); }
.cart-line { display: grid; grid-template-columns: 85px minmax(0, 1fr); gap: 18px; padding: 22px 0; border-bottom: 1px solid var(--line); align-items: start; }
.cart-line-art { background: var(--product-bg); aspect-ratio: 2/3; display: block; }
.cart-line-art .garment-art { width: 100%; height: 100%; display: block; }
.cart-line-heading { display: flex; justify-content: space-between; gap: 10px; }
.cart-line-heading h3 { font-size: 28px; min-width: 0; line-height: 1.25; }
.cart-line-heading span { font-size: var(--text-sm); padding-top: 5px; white-space: nowrap; }
.cart-line-info > p { font-size: var(--text-xs); color: var(--muted); margin-top: 7px; }
.cart-line-controls { display: flex; justify-content: space-between; gap: 9px; align-items: center; margin-top: 13px; }
.remove-button { font-size: var(--text-xs); background: transparent; text-decoration: underline; text-underline-offset: 3px; min-height: 44px; }
.drawer-foot { padding: 23px 27px max(22px, env(safe-area-inset-bottom)); border-top: 1px solid var(--line); }
.subtotal-row { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 10px 16px; margin-bottom: 16px; font-size: var(--text-lg); }
.drawer-foot > p { font-size: var(--text-xs); color: var(--muted); margin: 12px 0 20px; }
.drawer-foot .text-link { display: flex; width: max-content; margin: 10px auto 0; font-size: var(--text-sm); min-height: 44px; }
dialog.modal { width: min(610px, calc(100% - 30px)); max-height: calc(100dvh - 50px); border-radius: 4px; overflow: auto; }
.modal-content { padding: 27px; }
.modal-content h3 { font-size: 38px; margin-bottom: 18px; }
.modal-content > p { font-size: var(--text-base); color: var(--muted); margin-bottom: 24px; }
.quick-product { display: grid; grid-template-columns: 115px minmax(0, 1fr); gap: 22px; align-items: center; margin-bottom: 24px; }
.quick-product-art { background: var(--product-bg); aspect-ratio: 2/3; }
.quick-product-art .garment-art { display: block; height: 100%; width: 100%; }
.quick-product h3 { font-size: 38px; margin-bottom: 10px; }
.quick-product p { font-size: var(--text-sm); color: var(--muted); }
.quick-product .text-link { font-size: var(--text-sm); min-height: 44px; }
.search-large { display: flex; border-bottom: 1px solid var(--line-strong); }
.search-large input { flex: 1; min-width: 0; border: 0; background: transparent; padding: 15px 0; font-size: 20px; }
.search-suggestions { display: flex; gap: 9px; flex-wrap: wrap; margin-top: 24px; }
.search-suggestions a { font-size: var(--text-sm); border: 1px solid var(--line-strong); padding: 10px 17px; border-radius: 24px; }
.mobile-nav { display: grid; gap: 8px; }
.mobile-nav .nav-link { min-height: 94px; padding: 15px 43px 17px 18px; border-color: var(--line); gap: 7px; }
.mobile-nav .nav-link__label { font: 400 clamp(30px, 6vw, 40px)/1.15 var(--disp); white-space: normal; overflow-wrap: break-word; transform: none; }
.mobile-nav .nav-link__hint { font-size: var(--text-sm); white-space: normal; opacity: 1; transform: none; }
.mobile-nav .nav-link .nav-link__icon { top: 50%; margin-top: -9px; right: 15px; width: 19px; height: 19px; opacity: 1; transform: none; }
.mobile-nav .nav-link:is(:hover, :focus-visible) .nav-link__label { transform: translateX(4px); }
.mobile-nav .nav-link:is(:hover, :focus-visible) .nav-link__icon { transform: translateX(4px); }
.menu-dialog { scroll-padding-top: 140px; }
.menu-dialog .dialog-top { position: sticky; top: 0; z-index: 2; background: var(--paper); }
.zoom-art { max-height: 68dvh; aspect-ratio: 3/4; margin-inline: auto; background: var(--product-bg); }
.zoom-art .garment-art { display: block; width: 100%; height: 100%; }
.data-table { border-collapse: collapse; width: 100%; font-size: var(--text-sm); }
.data-table th, .data-table td { text-align: left; padding: 13px 12px; border-bottom: 1px solid var(--line); white-space: nowrap; }
.data-table th { font-size: var(--text-xs); font-weight: 500; text-transform: uppercase; letter-spacing: .8px; background: var(--mist); }
.table-scroll { overflow-x: auto; }

.checkout-layout, .cart-layout { display: grid; grid-template-columns: minmax(0, 1.3fr) minmax(0, .8fr); gap: 7%; align-items: start; padding-bottom: 70px; }
.panel { padding: 29px; min-width: 0; border: 1px solid var(--line); background: var(--white); }
.panel h2 { font-size: 36px; margin-bottom: 24px; }
.panel + .panel { margin-top: 22px; }
.demo-warning { padding: 19px 21px; background: var(--mist); border-left: 3px solid var(--rani); font-size: var(--text-sm); line-height: 1.65; margin-bottom: 27px; }
.demo-warning strong { display: block; margin-bottom: 3px; }
.form-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 18px; }
.form-grid .full-width { grid-column: 1/-1; }
.checkout-outcomes { display: grid; gap: 11px; margin-bottom: 22px; }
.outcome-option { display: flex; align-items: center; gap: 13px; border: 1px solid var(--line); padding: 14px 16px; cursor: pointer; }
.outcome-option:has(input:checked) { border-color: var(--rani); background: var(--accent-wash); }
.outcome-option span { display: block; font-size: var(--text-base); }
.outcome-option small { display: block; font-size: var(--text-xs); color: var(--muted); margin-top: 5px; }
.summary { background: var(--mist); border: 0; position: sticky; top: 25px; }
.summary .cart-line { grid-template-columns: 60px minmax(0, 1fr); gap: 14px; padding: 16px 0; }
.summary .cart-line h3 { font-size: 26px; }
.summary-totals { padding-top: 22px; }
.summary-totals > div { display: flex; justify-content: space-between; font-size: var(--text-base); margin-bottom: 12px; gap: 15px; }
.summary-totals > .summary-total { border-top: 1px solid var(--line); margin-top: 20px; padding-top: 19px; font-size: 24px; font-weight: 500; }
.summary-note { margin-top: 20px; font-size: var(--text-xs); color: var(--muted); }
.order-success { max-width: 760px; margin: 65px auto 85px; text-align: center; padding-inline: 20px; }
.success-seal { width: 76px; height: 76px; margin: 0 auto 30px; border: 1px solid var(--line); border-radius: 50%; background: var(--accent-wash); display: grid; place-items: center; }
.success-seal .icon { width: 29px; height: 29px; color: var(--rani); }
.order-success h1 { font-size: clamp(50px, 6.5vw, 80px); line-height: 1.1; letter-spacing: var(--display-tracking); margin-block: 16px 22px; }
.order-success > p { color: var(--muted); font-size: var(--text-base); max-width: 470px; margin: 0 auto 30px; }
.order-success .panel { text-align: left; margin-bottom: 27px; }
.success-actions { display: flex; flex-wrap: wrap; justify-content: center; gap: 13px; }

.admin-top { display: flex; justify-content: space-between; align-items: center; gap: 22px; }
.admin-stats { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 20px; margin-bottom: 30px; }
.stat { background: var(--mist); padding: 26px; min-width: 0; }
.stat .eyebrow { font-size: var(--text-xs); letter-spacing: 1.3px; color: var(--muted); }
.stat strong { display: block; font: 500 46px/1.4 var(--body); font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
.admin-section { margin-bottom: 40px; }
.admin-section > h2 { font-size: 40px; margin-bottom: 20px; }
.inventory-item { border-top: 1px solid var(--line); }
.inventory-item:last-child { border-bottom: 1px solid var(--line); }
.inventory-item > summary { list-style: none; display: grid; grid-template-columns: 54px minmax(0, 1fr) auto; gap: 19px; align-items: center; padding-block: 17px; }
.inventory-item > summary::-webkit-details-marker { display: none; }
.inventory-thumb { aspect-ratio: 2/3; background: var(--product-bg); }
.inventory-thumb .garment-art { display: block; height: 100%; width: 100%; }
.inventory-item h3 { font-size: 30px; }
.inventory-item summary p { color: var(--muted); font-size: var(--text-sm); }
.inventory-item summary > span { font-size: var(--text-sm); display: flex; align-items: center; gap: 10px; }
.inventory-form { display: grid; grid-template-columns: repeat(auto-fit, minmax(70px, 1fr)); gap: 15px; padding: 10px 0 22px; }
.inventory-form .price-field { grid-column: span 2; }
.inventory-form .inventory-save { grid-column: 1/-1; display: flex; gap: 20px; align-items: center; }
.inventory-form .error-text { margin: 0; }
.order-actions { display: flex; gap: 8px; }
.order-actions button { min-height: 44px; padding: 9px 14px; font-size: var(--text-xs); border: 1px solid var(--line-strong); border-radius: 23px; background: transparent; }
.status-badge { font-size: var(--text-xs); padding: 6px 12px; background: var(--mist); border-radius: 18px; }
.status-badge.refunded { background: var(--accent-wash); color: var(--rani); }
.reading-page { max-width: 820px; margin-inline: auto; padding: 65px var(--pad) 85px; }
.reading-page h1 { font-size: clamp(50px, 6.5vw, 78px); line-height: 1.1; letter-spacing: var(--display-tracking); margin-block: 18px 30px; }
.reading-page h2 { font-size: 36px; margin: 35px 0 16px; }
.reading-page > p { color: var(--muted); margin-bottom: 22px; font-size: var(--text-body); }
.reading-page .form-grid { margin-top: 29px; }
.reading-page .button { margin-top: 20px; }
.toast { position: fixed; z-index: 120; left: 50%; bottom: 24px; transform: translateX(-50%); width: max-content; max-width: calc(100% - 32px); padding: 16px 24px; border: 1px solid var(--line-strong); background: var(--paper); color: var(--ink); box-shadow: 0 8px 40px var(--shadow); font-size: var(--text-sm); border-radius: 4px; }
.toast.error { border-color: var(--danger); background: var(--accent-wash); color: var(--danger); }
.initial-loading { padding-block: 120px; }
.initial-loading h1 { font-size: clamp(48px, 6.5vw, 78px); line-height: 1.12; margin: 24px 0; }
.noscript-notice { padding: 24px; background: var(--accent-wash); color: var(--rani); position: fixed; inset: auto 0 0; }
.error-page { max-width: 660px; padding-block: 90px; text-align: center; margin: 0 auto; }
.error-page h1 { font-size: clamp(48px, 6.5vw, 76px); line-height: 1.12; margin: 20px 0; }
.error-page p { color: var(--muted); margin-bottom: 25px; }

@media (min-width: 1550px) {
  .hero { min-height: 735px; }
}
@media (max-width: 1240px) {
  .header-nav { display: none; }
  .header-bar { min-height: 128px; }
  .mobile-menu-trigger { display: inline-grid; justify-self: start; margin-left: -9px; }
  .header-bar .wordmark { font-size: clamp(48px, 5.8vw, 64px); }
}
@media (max-width: 1100px) {
  .hero { min-height: 600px; grid-template-columns: .95fr 1.05fr; }
  .hero-stage { --floor-y: 461px; min-height: 667px; }
  .stage-background { top: 73px; height: 420px; }
  .stage-figure { top: 68px; height: 435px; }
  .stage-sticker { right: -3%; top: 98px; width: 72px; height: 72px; font-size: 17px; }
  .stage-number { font-size: 52px; top: 98px; }
  .hero-product-note { top: 395px; left: -4%; }
  .hero-product-note h3 { font-size: 28px; }
  .stage-label { right: -18px; }
  .promise { padding-inline: 11px; font-size: var(--text-xs); gap: 9px; }
  .product-grid { gap: 30px 16px; grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .featured-section .product-grid { grid-template-columns: repeat(4, minmax(0, 1fr)); }
  .product-caption { flex-wrap: wrap; gap: 4px; }
  .product-caption h3 { font-size: 26px; }
  .collection-caption { padding: 18px; }
  .collection-caption .icon-button { right: 14px; bottom: 14px; width: 36px; height: 36px; }
  .collection-caption p { max-width: calc(100% - 48px); }
  .story-grid { gap: 6%; }
}
@media (max-width: 800px) {
  :root { --pad: 26px; }
  .header-bar { min-height: 116px; }
  .header-bar .wordmark { font-size: 58px; padding: 10px 8px; }
  .header-actions { gap: 4px; margin-right: -5px; }
  .bag-trigger > .bag-word { display: none; }
  .bag-trigger { gap: 6px; padding: 6px 2px; }
  .hero { grid-template-columns: 1fr 1fr; }
  .hero-copy { padding-block: 43px 45px; }
  .hero h1 { font-size: 56px; }
  .hero-copy .eyebrow { font-size: var(--text-xs); letter-spacing: 1.5px; }
  .hero-copy .eyebrow:before { width: 18px; }
  .hero-copy > p { font-size: var(--text-base); max-width: 290px; }
  .hero-actions { gap: 10px 16px; }
  .hero-actions .button { font-size: var(--text-sm); padding-inline: 19px; }
  .hero-actions .text-link { font-size: var(--text-sm); }
  .hero-footnote { font-size: var(--text-xs); margin-top: 35px; }
  .hero-stage { --floor-y: 428px; min-height: 617px; }
  .stage-background { top: 95px; height: 350px; left: 3%; right: -5%; }
  .stage-figure { top: 108px; height: 355px; width: 80%; left: 10%; }
  .hero-product-note { top: 376px; left: -7%; padding: 11px 17px; }
  .hero-product-note .eyebrow { font-size: var(--text-xs); }
  .stage-number { top: 108px; }
  .stage-sticker { top: 114px; right: -9%; }
  .stage-label { display: none; }
  .promise-grid { grid-template-columns: 1fr 1fr; padding-block: 14px; row-gap: 19px; }
  .promise { font-size: var(--text-xs); }
  .promise:nth-child(2) { border: 0; justify-content: flex-end; padding-right: 0; }
  .promise:nth-child(3) { padding-left: 0; justify-content: flex-start; }
  .section-heading h2 { font-size: 48px; }
  .section-heading p { max-width: 230px; font-size: var(--text-sm); }
  .collection-grid { gap: 14px; }
  .collection-tile { aspect-ratio: 3/4.5; }
  .collection-caption h3 { font-size: 32px; }
  .collection-caption p { font-size: var(--text-xs); max-width: none; }
  .collection-caption .icon-button { display: none; }
  .product-grid, .featured-section .product-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 29px 17px; }
  .card-quick { opacity: 1; translate: 0; pointer-events: auto; font-size: var(--text-sm); min-height: 44px; bottom: 10px; inset-inline: 10px; padding-inline: 13px; }
  .story-grid { gap: 30px; }
  .story-copy h2 { font-size: 50px; }
  .story-copy > p { font-size: var(--text-base); }
  .story-point { font-size: var(--text-sm); padding-block: 14px; }
  .story-art { aspect-ratio: 3/4.5; }
  .story-art .garment-art { width: 120%; left: -10%; }
  .story-art-caption { font-size: 26px; }
  .detail-grid { gap: 10px; }
  .detail-card span { font-size: var(--text-xs); padding: 7px 9px; left: 7px; bottom: 8px; }
  .faq-section { gap: 35px; padding-block: 20px 55px; }
  .faq-section h2 { font-size: 46px; }
  .newsletter-inner { gap: 30px; }
  .newsletter h2 { font-size: 40px; }
  .newsletter p { font-size: var(--text-sm); }
  .newsletter-form { width: 45%; flex-shrink: 0; }
  .footer-grid { grid-template-columns: 1.5fr 1fr 1fr; gap: 25px; }
  .footer-grid > :last-child { grid-column: 1/-1; border-top: 1px solid var(--line); padding-top: 20px; }
  .footer-grid > :last-child h3 { margin-bottom: 5px; }
  .product-layout { gap: 27px; }
  .product-info h1 { font-size: 52px; }
  .product-info { padding-top: 0; }
  .product-price { font-size: 26px; margin-block: 20px; }
  .size-option { min-width: 42px; }
  .size-options { gap: 6px; }
  .purchase-row { flex-wrap: wrap; }
  .purchase-row > .button { min-width: 150px; }
  .product-colour { font-size: var(--text-sm); }
  .product-main-art { aspect-ratio: 3/4.7; }
  .product-main-art .garment-art { object-fit: cover; }
  .product-info .accordion summary { font-size: var(--text-base); }
  .checkout-layout, .cart-layout { gap: 25px; }
  .panel { padding: 21px; }
  .summary .cart-line-heading { flex-wrap: wrap; }
}
@media (max-width: 600px) {
  :root { --pad: 20px; }
  .announcement { font-size: var(--text-xs); letter-spacing: .15px; padding-block: 11px; justify-content: center; text-align: center; }
  .announcement > :last-child { display: none; }
  .header-bar { min-height: 106px; grid-template-columns: minmax(44px, 1fr) auto minmax(102px, 1fr); }
  .header-bar .wordmark { font-size: clamp(42px, 8.7vw, 54px); gap: 8px; padding: 10px 0; }
  .wordmark__signature { font-size: var(--text-xs); letter-spacing: .12em; gap: 6px; }
  .wordmark__signature::before, .wordmark__signature::after { width: 15px; }
  .header-actions .icon-button { width: 44px; }
  .bag-trigger .icon { width: 19px; }
  .bag-count { min-width: 22px; height: 22px; font-size: var(--text-xs); }
  .hero { display: flex; flex-direction: column; min-height: auto; padding-top: 8px; }
  .hero-copy { padding-block: 33px 0; align-items: center; text-align: center; }
  .hero-copy .eyebrow { font-size: var(--text-xs); }
  .hero-copy .eyebrow:before { display: none; }
  .hero h1 { font-size: clamp(50px, 13.2vw, 72px); line-height: 1.08; margin-top: 20px; }
  .hero h1 br { display: none; }
  .hero h1 em { display: block; }
  .hero-copy > p { font-size: var(--text-base); max-width: 330px; margin-top: 21px; }
  .hero-actions { justify-content: center; gap: 18px; margin-top: 21px; }
  .hero-actions .button { min-height: 50px; font-size: var(--text-sm); padding-inline: 19px; }
  .hero-actions .text-link { min-height: 44px; font-size: var(--text-sm); }
  .hero-footnote { display: none; }
  .hero-stage { --floor-y: 354px; margin-top: 16px; min-height: 518px; width: 100%; }
  .stage-background { top: 29px; height: 348px; left: 8%; right: 8%; border-radius: 47% 47% 8% 8%; }
  .stage-background:before { inset: -9px 11px 12px -9px; }
  .stage-figure { top: 11px; width: 66%; height: 369px; left: 17%; }
  .stage-number { top: 49px; font-size: 52px; left: 15%; }
  .stage-sticker { top: 58px; right: 4%; width: 70px; height: 70px; font-size: 16px; }
  .hero-product-note { top: 298px; left: 2%; padding: 10px 16px; }
  .hero-product-note h3 { font-size: 28px; }
  .hero-product-note a { gap: 27px; }
  .hero-product-note p { font-size: var(--text-xs); }
  .hero-navigation { bottom: 12px; }
  .hero-controls { gap: 17px; }
  .hero-controls .icon-button { width: 44px; height: 44px; }
  .promise { font-size: var(--text-xs); gap: 8px; }
  .promise .icon { width: 16px; height: 16px; }
  .section-heading { flex-direction: column; align-items: flex-start; gap: 14px; margin-bottom: 29px; }
  .section-heading h2 { font-size: 44px; }
  .section-heading .eyebrow { font-size: var(--text-xs); letter-spacing: 2px; }
  .section-heading p { display: none; }
  .section-heading .text-link { font-size: var(--text-sm); white-space: nowrap; }
  .section-heading .text-link .icon { display: none; }
  .collection-grid { gap: 12px; grid-template-columns: 1fr 1fr; }
  .collection-tile { aspect-ratio: 3/4.3; }
  .collection-tile:last-child { grid-column: 1/-1; aspect-ratio: 1.8/1; }
  .collection-tile:last-child .garment-art { width: 48%; height: 160%; top: -3%; right: 0; }
  .collection-tile:last-child .collection-index { font-size: 120px; left: 21px; top: 0; }
  .collection-tile:last-child .collection-caption { background: none; }
  .collection-tile:last-child .collection-caption p { max-width: 165px; }
  .collection-index { font-size: 95px; top: 16px; left: 12px; }
  .collection-caption { padding: 15px 12px; }
  .collection-caption h3 { font-size: 28px; }
  .collection-caption p { font-size: var(--text-sm); max-width: 150px; line-height: 1.45; }
  .collection-tile:not(:last-child) .collection-caption p { display: none; }
  .tab-row { gap: 6px; margin-bottom: 23px; }
  .tab { padding: 10px 14px; font-size: var(--text-sm); min-height: 44px; }
  .product-grid, .featured-section .product-grid { gap: 28px 12px; }
  .card-quick { inset-inline: 7px; bottom: 8px; min-height: 44px; padding: 10px 12px; font-size: var(--text-xs); }
  .card-quick .icon { width: 13px; height: 13px; }
  .product-badge { top: 8px; left: 8px; }
  .pill { padding: 4px 8px; min-height: 27px; font-size: var(--text-xs); letter-spacing: .3px; }
  .product-caption { padding-top: 11px; }
  .product-caption h3 { font-size: 26px; }
  .product-caption p { font-size: var(--text-xs); }
  .product-caption > span { font-size: var(--text-base); padding-top: 7px; width: 100%; }
  .section-end { margin-top: 31px; }
  .story-grid { grid-template-columns: 1fr; gap: 30px; }
  .story-art { aspect-ratio: 1.15/1; }
  .story-art .garment-art { width: 83%; height: 150%; left: 9%; top: -4%; }
  .story-art-caption { font-size: 30px; max-width: 160px; }
  .story-copy h2 { font-size: 54px; max-width: 350px; }
  .story-copy > p { font-size: var(--text-body); }
  .story-points { margin-block: 25px; }
  .story-point { font-size: var(--text-sm); padding-block: 16px; }
  .detail-grid { grid-template-columns: 1fr 1fr; gap: 12px; }
  .detail-card span { font-size: var(--text-xs); padding: 7px 11px; }
  .faq-section { grid-template-columns: 1fr; gap: 28px; padding-block: 15px 42px; }
  .faq-section h2 { font-size: 48px; max-width: 330px; }
  .faq-section > div:first-child > p { font-size: var(--text-base); }
  .newsletter { padding-block: 33px; }
  .newsletter-inner { flex-direction: column; align-items: stretch; gap: 25px; }
  .newsletter h2 { font-size: 44px; }
  .newsletter-form { width: 100%; }
  .footer { padding-top: 36px; }
  .footer-grid { grid-template-columns: 1fr 1fr; gap: 26px; }
  .footer-brand { grid-column: 1/-1; }
  .footer-brand > p { max-width: 280px; }
  .footer-links h3 { margin-bottom: 10px; }
  .footer-links a { font-size: var(--text-sm); min-height: 44px; padding-block: 10px; }
  .footer-word { padding-block: 29px 20px; }
  .footer-bottom { flex-direction: column; gap: 10px; font-size: var(--text-xs); padding-top: 18px; }
  .page-top { padding-top: 23px; }
  .breadcrumbs { font-size: var(--text-xs); margin-bottom: 24px; }
  .page-heading { padding-block: 7px 25px; }
  .page-heading h1 { font-size: 56px; }
  .page-heading p { font-size: var(--text-base); }
  .catalog-controls { gap: 14px; padding-block: 18px; }
  .search-field { flex-basis: 100%; }
  .catalog-select { flex: 1; min-width: 100px; }
  .field input, .field select, .field textarea { font-size: var(--text-base); }
  .catalog-controls .field select { font-size: var(--text-base); }
  .check-field { font-size: var(--text-sm); }
  .catalog-meta { font-size: var(--text-xs); }
  .product-layout { grid-template-columns: 1fr; gap: 30px; padding-bottom: 40px; }
  .product-main-art { aspect-ratio: 3/3.7; }
  .gallery-thumbnails { grid-template-columns: repeat(3, 63px); }
  .product-info h1 { font-size: 60px; }
  .product-info .product-subtitle { font-size: var(--text-base); }
  .product-price { margin-block: 19px; padding-bottom: 20px; }
  .size-option { min-width: 49px; }
  .size-options { gap: 10px; }
  .purchase-row { flex-wrap: nowrap; }
  .purchase-row > .button { font-size: var(--text-sm); }
  .quantity button { width: 38px; }
  .quantity input { font-size: var(--text-base); width: 30px; }
  .product-perks > div { font-size: var(--text-xs); }
  .checkout-layout, .cart-layout { grid-template-columns: 1fr; gap: 30px; padding-bottom: 40px; }
  .summary { position: static; }
  .panel { padding: 21px; }
  .panel h2 { font-size: 34px; }
  .form-grid { grid-template-columns: 1fr; gap: 16px; }
  .form-grid .full-width { grid-column: auto; }
  .order-success { margin-block: 43px; padding-inline: 0; }
  .order-success h1 { font-size: 56px; }
  .admin-top { align-items: start; flex-direction: column; gap: 0; margin-bottom: 24px; }
  .admin-stats { grid-template-columns: 1fr; gap: 9px; }
  .stat { padding: 20px 18px; }
  .stat .eyebrow { font-size: var(--text-xs); letter-spacing: 1px; }
  .stat strong { font-size: 36px; }
  .inventory-item > summary { gap: 12px; grid-template-columns: 44px minmax(0, 1fr) auto; }
  .inventory-item h3 { font-size: 28px; }
  .inventory-item summary p { font-size: var(--text-xs); }
  .inventory-item summary > span { font-size: var(--text-xs); gap: 5px; }
  .inventory-form { gap: 12px; }
  .inventory-form .inventory-save { flex-wrap: wrap; gap: 12px; }
  .reading-page { padding-block: 40px 60px; }
  .reading-page h1 { font-size: 56px; }
  .reading-page > p { font-size: var(--text-body); }
  .dialog-top { padding-left: 21px; }
  .dialog-top h2 { font-size: 34px; }
  .drawer-body { padding-inline: 21px; }
  .drawer-foot { padding-inline: 21px; }
  .shipping-progress { padding-inline: 21px; }
  .cart-line { grid-template-columns: 73px minmax(0, 1fr); gap: 14px; }
  .cart-line-heading h3 { font-size: 26px; }
  .cart-line-controls .quantity button { width: 33px; }
  .modal-content { padding: 22px; }
  .quick-product { grid-template-columns: 93px minmax(0, 1fr); gap: 17px; }
  .quick-product h3 { font-size: 34px; }
}
@media (max-width: 350px) {
  :root { --pad: 16px; }
  .header-bar .wordmark { font-size: 40px; }
  .hero h1 { font-size: 48px; }
  .hero-stage { --floor-y: 308px; min-height: 472px; }
  .stage-background { height: 302px; }
  .stage-figure { height: 321px; }
  .hero-product-note { top: 262px; padding: 8px 12px; }
  .stage-sticker { width: 62px; height: 62px; font-size: 14px; }
  .promise { font-size: var(--text-xs); gap: 7px; }
  .product-caption h3 { font-size: 24px; }
  .purchase-row { gap: 8px; }
  .purchase-row .button { font-size: var(--text-sm); padding-inline: 14px; min-width: 0; }
  .size-options { gap: 7px; }
  .size-option { min-width: 45px; }
}
@media (prefers-reduced-motion: reduce) {
  html { scroll-behavior: auto; }
  *, *:before, *:after { animation-duration: .01ms !important; animation-iteration-count: 1 !important; transition-duration: .01ms !important; }
  .wordmark .wordmark__name, .wordmark::before, .wordmark .wordmark__signature::before, .wordmark .wordmark__signature::after,
  .nav-link::before, .nav-link .nav-link__label, .nav-link .nav-link__hint, .nav-link .nav-link__icon,
  .button:not(:disabled):is(:hover, :focus-visible, :active), .button:not(:disabled):is(:hover, :focus-visible) > .icon,
  .text-link:is(:hover, :focus-visible) > .icon, .header-actions .icon-button:is(:hover, :focus-visible) .icon,
  .mobile-menu-trigger:is(:hover, :focus-visible) .icon, .bag-trigger:is(:hover, :focus-visible) .bag-count { transform: none !important; }
  .stage-world, .hero-look-button span, .collection-tile .collection-art, .collection-tile .collection-index,
  .collection-tile .collection-caption h3, .collection-tile .collection-caption p,
  .collection-tile .collection-caption .icon-button, .collection-tile .collection-caption .icon,
  .product-card .product-picture .garment-art, .product-card .card-quick .icon { transform: none !important; }
  .stage-world { animation: none; }
  .collection-tile::after { display: none; }
}



//------------ lib/utils.js
export function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[character]);
}

export function money(minor) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 2 }).format(minor / 100);
}

export function niceDate(value) {
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" }).format(new Date(value));
}

export function icon(name, className = "") {
  const paths = {
    arrow: '<path d="M4 12h15M13 5l7 7-7 7"/>',
    chevron: '<path d="m9 5 7 7-7 7"/>',
    search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',
    bag: '<path d="M5 7h14l1 14H4L5 7Z"/><path d="M8 8V6a4 4 0 0 1 8 0v2"/>',
    close: '<path d="m6 6 12 12M6 18 18 6"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    minus: '<path d="M5 12h14"/>',
    menu: '<path d="M4 8h16M4 16h16"/>',
    check: '<path d="m5 12 4 4L19 6"/>',
    leaf: '<path d="M19 3C7 2 2 8 5 15c7 5 14-1 14-12Z"/><path d="M4 21c1-6 5-10 10-13"/>',
    box: '<path d="m3 7 9-4 9 4v11l-9 4-9-4V7Zm0 0 9 4 9-4M12 11v11M7 5l9 4"/>',
    globe: '<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/>',
    heart: '<path d="M12 20 4 12C-2 6 6-1 12 6c6-7 14 0 8 6l-8 8Z"/>',
    lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3"/>',
    sliders: '<path d="M4 6h16M4 12h16M4 18h16"/><circle cx="8" cy="6" r="2"/><circle cx="16" cy="12" r="2"/><circle cx="10" cy="18" r="2"/>',
    zoom: '<circle cx="10" cy="10" r="6"/><path d="m15 15 6 6M7 10h6M10 7v6"/>',
    undo: '<path d="M8 4 3 9l5 5M3 9h11a6 6 0 0 1 0 12"/>',
    grid: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 6 9 7 9-7"/>',
    star: '<path d="m12 2 2.5 7.5H22l-6 4.5 2 8-6-5-6 5 2-8-6-4.5h7.5L12 2Z"/>',
  };
  return `<svg class="icon ${escapeHtml(className)}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] || paths.arrow}</svg>`;
}




//---------- public/fonts/viaoda-libre-ofl.txt

Copyright 2020 The Viaodalibre Project Authors (https://github.com/bettergui/ViaodaLibre)

This Font Software is licensed under the SIL Open Font License, Version 1.1.
This license is copied below, and is also available with a FAQ at:
http://scripts.sil.org/OFL


-----------------------------------------------------------
SIL OPEN FONT LICENSE Version 1.1 - 26 February 2007
-----------------------------------------------------------

PREAMBLE
The goals of the Open Font License (OFL) are to stimulate worldwide
development of collaborative font projects, to support the font creation
efforts of academic and linguistic communities, and to provide a free and
open framework in which fonts may be shared and improved in partnership
with others.

The OFL allows the licensed fonts to be used, studied, modified and
redistributed freely as long as they are not sold by themselves. The
fonts, including any derivative works, can be bundled, embedded,
redistributed and/or sold with any software provided that any reserved
names are not used by derivative works. The fonts and derivatives,
however, cannot be released under any other type of license. The
requirement for fonts to remain under this license does not apply
to any document created using the fonts or their derivatives.

DEFINITIONS
"Font Software" refers to the set of files released by the Copyright
Holder(s) under this license and clearly marked as such. This may
include source files, build scripts and documentation.

"Reserved Font Name" refers to any names specified as such after the
copyright statement(s).

"Original Version" refers to the collection of Font Software components as
distributed by the Copyright Holder(s).

"Modified Version" refers to any derivative made by adding to, deleting,
or substituting -- in part or in whole -- any of the components of the
Original Version, by changing formats or by porting the Font Software to a
new environment.

"Author" refers to any designer, engineer, programmer, technical
writer or other person who contributed to the Font Software.

PERMISSION & CONDITIONS
Permission is hereby granted, free of charge, to any person obtaining
a copy of the Font Software, to use, study, copy, merge, embed, modify,
redistribute, and sell modified and unmodified copies of the Font
Software, subject to the following conditions:

1) Neither the Font Software nor any of its individual components,
in Original or Modified Versions, may be sold by itself.

2) Original or Modified Versions of the Font Software may be bundled,
redistributed and/or sold with any software, provided that each copy
contains the above copyright notice and this license. These can be
included either as stand-alone text files, human-readable headers or
in the appropriate machine-readable metadata fields within text or
binary files as long as those fields can be easily viewed by the user.

3) No Modified Version of the Font Software may use the Reserved Font
Name(s) unless explicit written permission is granted by the corresponding
Copyright Holder. This restriction only applies to the primary font name as
presented to the users.

4) The name(s) of the Copyright Holder(s) or the Author(s) of the Font
Software shall not be used to promote, endorse or advertise any
Modified Version, except to acknowledge the contribution(s) of the
Copyright Holder(s) and the Author(s) or with their explicit written
permission.

5) The Font Software, modified or unmodified, in part or in whole,
must be distributed entirely under this license, and must not be
distributed under any other license. The requirement for fonts to
remain under this license does not apply to any document created
using the Font Software.

TERMINATION
This license becomes null and void if any of the above conditions are
not met.

DISCLAIMER
THE FONT SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND,
EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO ANY WARRANTIES OF
MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT
OF COPYRIGHT, PATENT, TRADEMARK, OR OTHER RIGHT. IN NO EVENT SHALL THE
COPYRIGHT HOLDER BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY,
INCLUDING ANY GENERAL, SPECIAL, INDIRECT, INCIDENTAL, OR CONSEQUENTIAL
DAMAGES, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING
FROM, OUT OF THE USE OR INABILITY TO USE THE FONT SOFTWARE OR FROM
OTHER DEALINGS IN THE FONT SOFTWARE.

  
//------ lib/views.js
  import { BRAND, BRAND_NAME, BRAND_DESIGNER, COLLECTIONS, FREE_SHIPPING, SIZES, filterProducts } from "./catalog.js";
import { productsFor, quoteCart } from "./commerce.js";
import { garmentArt } from "./art.js";
import { carouselSlot, wrapIndex } from "./motion.js";
import { escapeHtml as esc, icon, money, niceDate } from "./utils.js";

const link = (href, text, className = "") => `<a data-link href="${esc(href)}" class="${className}">${text}</a>`;
const available = (product) => Object.values(product.stock).some((quantity) => quantity > 0);
const collectionName = (id) => COLLECTIONS.find((collection) => collection.id === id)?.name ?? "The collection";
const arrowLink = (href, text, className = "text-link") => link(href, `${esc(text)} ${icon("arrow")}`, className);
const errorSlot = '<p class="error-text" data-error role="alert" tabindex="-1"></p>';
const breadcrumb = (text, parent = "") => `<nav class="breadcrumbs" aria-label="Breadcrumb">${link("/", "Home")}<span>/</span>${parent ? `${link("/collections", "The collection")}<span>/</span>` : ""}<span aria-current="page">${esc(text)}</span></nav>`;

const mainNavigation = [
  { key: "collection", href: "/collections", label: "The collection", hint: "Explore the edit" },
  { key: "new", href: "/collections?sort=new", label: "New arrivals", hint: "The latest pieces" },
  { key: "story", href: "/about", label: "Our story", hint: `Meet ${BRAND_NAME}` },
];

export function navigationIsActive(key, url) {
  const path = url.pathname.replace(/\/+$/, "") || "/";
  const isCollection = path === "/collections";
  const isNew = isCollection && url.searchParams.get("sort") === "new";
  const selected = url.searchParams.get("collection");
  const hasCategory = COLLECTIONS.some((item) => item.id !== "all" && item.id === selected);
  if (key === "collection") return (isCollection && !isNew) || path.startsWith("/products/");
  if (key === "all") return (isCollection && !isNew && !hasCategory) || path.startsWith("/products/");
  if (key === "new") return isNew;
  if (key === "story") return path === "/about";
  if (key === "contact") return path === "/contact";
  if (key === "admin") return path === "/admin";
  return isCollection && !isNew && hasCategory && selected === key;
}

function navigationLink(item, url) {
  const active = navigationIsActive(item.key, url);
  const current = url.pathname.startsWith("/products/") ? "location" : "page";
  return `<a data-link data-nav-key="${esc(item.key)}" href="${esc(item.href)}" class="nav-link${active ? " is-active" : ""}"${active ? ` aria-current="${current}"` : ""}><span class="nav-link__label">${esc(item.label)}</span><span class="nav-link__hint" aria-hidden="true">${esc(item.hint)}</span>${icon("arrow", "nav-link__icon")}</a>`;
}

function wordmark() {
  return `<a data-link href="/" class="wordmark" aria-label="${esc(BRAND)} home"><span class="wordmark__name">${esc(BRAND_NAME)}</span><span class="wordmark__signature">by <strong>${esc(BRAND_DESIGNER)}</strong></span></a>`;
}

export function mobileNavigation(url) {
  const items = [
    { key: "all", href: "/collections", label: "The collection", hint: "All the pieces, all the possibilities" },
    mainNavigation[1],
    ...COLLECTIONS.slice(1).map((item) => ({
      key: item.id, href: `/collections?collection=${item.id}`,
      label: item.name, hint: item.description,
    })),
    mainNavigation[2],
    { key: "contact", href: "/contact", label: "A little hello", hint: `A note to ${BRAND_NAME}` },
    { key: "admin", href: "/admin", label: "Admin preview", hint: "Behind the sample collection" },
  ];
  return `<nav class="mobile-nav" aria-label="Mobile navigation">${items.map((item) => navigationLink(item, url)).join("")}</nav>`;
}

export function header(state, url = new URL("http://localhost/")) {
  return `<div class="announcement"><span>Beautifully everyday. Free <strong>demo</strong> shipping over $150.</span><span class="demo-label"><i class="demo-dot"></i> LOCAL DEMO &nbsp; / &nbsp; NO REAL PAYMENTS &nbsp; ${link("/admin", "Admin preview")}</span></div>
  <header class="header-bar shell">
    <nav class="header-nav" aria-label="Main navigation">${mainNavigation.map((item) => navigationLink(item, url)).join("")}</nav>
    <button class="icon-button mobile-menu-trigger" data-action="menu" data-dialog-trigger aria-haspopup="dialog" aria-controls="dialog" aria-expanded="false" aria-label="Open navigation menu">${icon("menu")}</button>
    ${wordmark()}
    <div class="header-actions"><button class="icon-button" data-action="search" data-dialog-trigger aria-haspopup="dialog" aria-controls="dialog" aria-expanded="false" aria-label="Search the collection">${icon("search")}</button>
      <button class="bag-trigger" data-action="bag" data-dialog-trigger aria-haspopup="dialog" aria-controls="dialog" aria-expanded="false" aria-label="Open your shopping bag">${icon("bag")}<span class="bag-word">Bag</span><span class="bag-count" data-bag-count>${quoteCart(state).count}</span></button></div>
  </header>`;
}

export function footer() {
  return `<section class="newsletter"><div class="shell newsletter-inner"><div><span class="eyebrow">A note from ${esc(BRAND_NAME)}</span><h2>Good things, in your inbox.</h2><p>New pieces, little stories, and a little inspiration.</p></div>
    <form class="newsletter-form" data-form="newsletter"><label for="newsletter-email" class="sr-only">Email address</label><div class="email-field"><input id="newsletter-email" name="email" type="email" placeholder="Your email address" required maxlength="254" autocomplete="email"><button class="icon-button" aria-label="Preview newsletter signup">${icon("arrow")}</button></div><small>Demo form only. Your email is not saved or sent.</small>${errorSlot}</form></div></section>
    <footer class="footer"><div class="shell">
      <div class="footer-grid"><div class="footer-brand">${wordmark()}<p>A considered wardrobe for the beautifully ordinary. An original, illustrated sample store made for you to explore.</p></div>
        <div class="footer-links"><h3>Explore</h3>${link("/collections", "All pieces")}${link("/collections?collection=sets", "Everyday sets")}${link("/collections?collection=dresses", "Easy dresses")}${link("/collections?collection=scarves", "Scarves & layers")}</div>
        <div class="footer-links"><h3>A little help</h3>${link("/contact", `Contact ${esc(BRAND_NAME)}`)}${link("/shipping", "Shipping")}${link("/returns", "Returns & exchanges")}${link("/faq", "Your questions")}</div>
        <div class="footer-links"><h3>Make it yours</h3><p>Sample products. Original illustrations.<br>No real purchases or messages.</p>${link("/admin", "Explore the admin preview")}${link("/about", "About this demo")}</div>
      </div><div class="footer-word" aria-hidden="true">${esc(BRAND_NAME)}</div>
      <div class="footer-bottom"><span>${esc(BRAND)} &copy; ${new Date().getFullYear()} &nbsp; / &nbsp; Local demonstration. Sample prices in USD.</span><span>${link("/privacy", "Demo privacy")} &nbsp;&nbsp; ${link("/terms", "Demo terms")} &nbsp;&nbsp; <button class="remove-button" data-action="reset">Reset demo</button></span></div>
    </div></footer>`;
}

export function productCard(product) {
  const inStock = available(product);
  return `<article class="product-card ${inStock ? "" : "sold-out"}" data-motion-surface="product">
    <div class="product-picture" style="--product-bg:${product.background}">
      ${link(`/products/${product.slug}`, garmentArt(product, { scene: true }), "")}
      ${!inStock ? '<span class="pill product-badge sold">Coming back soon</span>' : product.newArrival ? '<span class="pill product-badge">Just arrived</span>' : product.bestSeller ? `<span class="pill product-badge">A ${esc(BRAND_NAME)} favourite</span>` : ""}
      <button class="card-quick" data-action="quick-add" data-id="${product.id}" ${inStock ? "" : "disabled"} aria-label="${inStock ? "Choose" : "Sold out:"} ${esc(product.name)}">${inStock ? "A closer look" : "Sold out"} ${icon("plus")}</button>
    </div><div class="product-caption"><div><h3>${link(`/products/${product.slug}`, esc(product.name))}</h3><p><span class="colour-dot" style="--swatch:${product.color}"></span>${esc(product.colorName)}</p></div><span>${money(product.priceMinor)}</span></div>
  </article>`;
}

export function heroLooks(state) {
  return productsFor(state).slice(0, 4);
}

export function heroStage(state, index) {
  const products = heroLooks(state);
  const active = wrapIndex(index, products.length);
  const selected = products[active];
  return `<div class="stage-background" data-hero-background style="--stage-color:${selected.background}"></div>
    <div class="stage-glow" data-hero-glow style="--glow-color:${selected.color}" aria-hidden="true"></div>
    <span class="stage-number" data-hero-number aria-hidden="true">${String(active + 1).padStart(2, "0")}</span>
    <span class="stage-label" aria-hidden="true">The everyday edit / No. 01</span><div class="stage-ground"></div>
    <div class="stage-world"><div class="stage-ring" aria-hidden="true"></div>${products.map((product, itemIndex) => `<div class="stage-figure" data-hero-model="${product.id}" data-look-index="${itemIndex}" data-slot="${carouselSlot(itemIndex, active, products.length)}" role="img" aria-label="Original illustration of ${esc(product.name)}" aria-hidden="${itemIndex !== active}">${garmentArt(product)}</div>`).join("")}</div>
    <span class="stage-sticker" aria-hidden="true">a little<br>everyday<br>beautiful</span>
    <div class="hero-product-note"><span class="eyebrow">In the spotlight</span><a data-link data-hero-link href="/products/${selected.slug}"><div><h3 data-hero-name>${esc(selected.name)}</h3><p data-hero-description>${money(selected.priceMinor)} / ${esc(selected.colorName)}</p></div>${icon("arrow")}</a></div>
    <div class="hero-navigation"><div class="hero-look-picker" role="group" aria-label="Choose a featured look">${products.map((product, itemIndex) => `<button class="hero-look-button${itemIndex === active ? " is-active" : ""}" data-action="hero-select" data-index="${itemIndex}" aria-label="Show look ${itemIndex + 1}: ${esc(product.name)}" aria-pressed="${itemIndex === active}"><span style="--swatch:${product.color}" aria-hidden="true"></span></button>`).join("")}</div>
    <div class="hero-controls"><button class="icon-button previous" data-action="hero-prev" aria-label="Previous featured look">${icon("arrow")}</button><span aria-live="polite" aria-atomic="true"><span data-hero-count>${String(active + 1).padStart(2, "0")} / ${String(products.length).padStart(2, "0")}</span><span class="sr-only" data-hero-announcement> ${esc(selected.name)}</span></span><button class="icon-button" data-action="hero-next" aria-label="Next featured look">${icon("arrow")}</button></div></div>
    <p id="hero-help" class="sr-only">Use left and right arrows, Home or End, swipe or drag, or choose a colour button. The looks do not rotate automatically.</p>`;
}

export function featuredGrid(state, collection) {
  const products = filterProducts(productsFor(state), { collection }).slice(0, 4);
  return products.map(productCard).join("");
}

function home(state, ui) {
  const products = productsFor(state);
  const collections = [
    { product: products[0], id: "sets", title: "Everyday sets", description: "Your everyday, beautifully put together.", color: "var(--stage-bg)" },
    { product: products[2], id: "dresses", title: "Easy dresses", description: "A little room for a beautiful day.", color: "var(--accent-wash)" },
    { product: products[9], id: "scarves", title: "Softer layers", description: "The finishing touch that feels like you.", color: "var(--mist)" },
  ];
  return `<section class="hero shell"><div class="hero-copy"><span class="eyebrow">The everyday edit / No. 01</span><h1>Simple pieces.<br><em>Beautiful days.</em></h1><p>Easy silhouettes. Thoughtful details. Pieces that feel a little more like you.</p><div class="hero-actions">${arrowLink("/collections", "Discover the collection", "button")}${link("/about", "A little about us", "text-link")}</div><div class="hero-footnote">${icon("leaf")} An imagined collection. A real little possibility.</div></div>
    <div id="hero-stage" class="hero-stage" data-motion-surface="hero" tabindex="0" role="region" aria-roledescription="carousel" aria-label="Featured looks" aria-describedby="hero-help">${heroStage(state, ui.heroIndex)}</div></section>
    <section class="promise-strip" aria-label="Demo store information"><div class="shell promise-grid">
      <div class="promise">${icon("leaf")} Original illustrated collection</div><div class="promise">${icon("box")} Free demo shipping over $150</div><div class="promise">${icon("heart")} Your new everyday favourites</div><div class="promise">${icon("lock")} A preview. No real payments.</div>
    </div></section>
    <section class="shell section"><div class="section-heading"><div><span class="eyebrow">Find your kind of everyday</span><h2>Good things, in good company.</h2></div><p>Go together. Stand apart. A little something for every version of you.</p></div>
      <div class="collection-grid">${collections.map((collection, i) => link(`/collections?collection=${collection.id}`, `<span class="collection-index" aria-hidden="true">0${i + 1}</span><div class="collection-art" aria-hidden="true">${garmentArt(collection.product)}</div><div class="collection-caption"><h3>${collection.title}</h3><p>${collection.description}</p><span class="icon-button">${icon("arrow")}</span></div>`, "collection-tile").replace('class="collection-tile"', `class="collection-tile" data-motion-surface="collection" style="--tile-bg:${collection.color}"`)).join("")}</div>
    </section>
    <section class="featured-section section"><div class="shell"><div class="section-heading"><div><span class="eyebrow">Love at first wear</span><h2>The ${esc(BRAND_NAME)} edit.</h2></div>${arrowLink("/collections", "See every piece")}</div>
      <div class="tab-row" role="group" aria-label="Featured collection">${COLLECTIONS.map((collection) => `<button class="tab ${ui.homeFilter === collection.id ? "active" : ""}" data-action="home-filter" data-filter="${collection.id}" aria-pressed="${ui.homeFilter === collection.id}">${collection.name}</button>`).join("")}</div>
      <div id="featured-grid" class="product-grid">${featuredGrid(state, ui.homeFilter)}</div><div class="section-end">${arrowLink("/collections", "Find your favourite", "button outline")}</div></div>
    </section>
    <section class="shell section"><div class="story-grid"><div class="story-art">${garmentArt(products[1])}<span class="story-art-caption">A little slower.<br>A little more you.</span></div><div class="story-copy"><span class="eyebrow">The ${esc(BRAND_NAME)} point of view</span><h2>Fewer pieces.<br><em>More possibilities.</em></h2><p>We imagine a wardrobe that makes room for living. Relaxed shapes, little botanical details, and colours borrowed from an unhurried afternoon.</p><div class="story-points"><div class="story-point"><span>01</span> An original collection, illustrated from scratch.</div><div class="story-point"><span>02</span> A sample of what your own brand could become.</div><div class="story-point"><span>03</span> Your story, your photography, your next chapter.</div></div>${arrowLink("/about", `Discover the ${BRAND_NAME} story`)}</div></div></section>
    <section class="shell section" style="padding-top:0"><div class="section-heading"><div><span class="eyebrow">It's the little things</span><h2>Come a little closer.</h2></div><p>Botanical lines. Gentle colours. The details that make a piece feel personal.</p></div><div class="detail-grid">${products.slice(0, 4).map((product) => link(`/products/${product.slug}`, `${garmentArt(product, { scene: true, detail: true })}<span>${esc(product.name)} ${icon("arrow")}</span>`, "detail-card").replace('class="detail-card"', `class="detail-card" style="--product-bg:${product.background}"`)).join("")}</div></section>
    <section class="shell faq-section"><div><span class="eyebrow">Before you make yourself at home</span><h2>A little help<br>along the way.</h2><p>This is an interactive sample, not a live shop. Here is what you can try.</p></div>${faqList()}</section>`;
}

export function faqList() {
  return `<div class="accordion"><details><summary>Can I actually buy these pieces?</summary><p>Not in this demo. You can choose sizes, fill your bag, and simulate a successful or declined checkout. No card details, payments, or shipments are involved.</p></details>
    <details><summary>Will my bag stay when I come back?</summary><p>Yes, when browser storage is enabled. Your bag, sample orders, and admin edits stay in this browser on this local address. Nothing is sent to a server.</p></details>
    <details><summary>What does delivery cost in the sample?</summary><p>The sample uses USD pricing, $8 demo delivery, and free demo delivery from $150. Sample tax is $0. These are illustrations, not real shipping or tax policies.</p></details>
    <details><summary>Can I change products and inventory?</summary><p>Open Admin preview to change sample prices and stock, see demo orders, or simulate fulfilment and refunds. It has no authentication and must not be used as a real admin system.</p></details></div>`;
}

function catalog(url, state) {
  const params = url.searchParams;
  const collection = COLLECTIONS.some((item) => item.id === params.get("collection")) ? params.get("collection") : "all";
  const size = [...SIZES, "One size"].includes(params.get("size")) ? params.get("size") : "";
  const sorts = { featured: `${BRAND_NAME} edit`, new: "New arrivals", "price-asc": "Price: low to high", "price-desc": "Price: high to low", name: "Name: A to Z" };
  const sort = Object.hasOwn(sorts, params.get("sort")) ? params.get("sort") : "featured";
  const query = (params.get("q") || "").slice(0, 80);
  const items = filterProducts(productsFor(state), { collection, query, size, sort, available: params.get("inStock") === "1" });
  const count = items.length;
  const pageCount = Math.max(1, Math.ceil(count / 8));
  const requestedPage = Number(params.get("page") || 1);
  const page = Number.isInteger(requestedPage) ? Math.min(Math.max(1, requestedPage), pageCount) : 1;
  const shown = items.slice((page - 1) * 8, page * 8);
  const title = collection === "all" ? "The everyday collection." : collectionName(collection);
  const pageLink = (number) => {
    const next = new URLSearchParams(params);
    next.set("page", number);
    return `/collections?${next}`;
  };
  return `<div class="shell page-top">${breadcrumb("The collection")}<header class="page-heading"><span class="eyebrow">Pieces to make your own</span><h1>${title}</h1><p>A palette of soft shades, easy shapes, and thoughtful details. Find your kind of beautiful.</p></header>
    <div class="tab-row">${COLLECTIONS.map((item) => link(`/collections?collection=${item.id}`, esc(item.name), `tab ${collection === item.id ? "active" : ""}`)).join("")}</div>
    <form id="catalog-filters" class="catalog-controls" data-form="filters"><input name="collection" type="hidden" value="${esc(collection)}">
      <label class="field search-field"><span>FIND A PIECE</span><span class="search-input"><input type="search" name="q" value="${esc(query)}" placeholder="Try sage, rose, or a name..." maxlength="80"><button class="icon-button" aria-label="Search products">${icon("search")}</button></span></label>
      <label class="field catalog-select"><span>YOUR SIZE</span><select name="size" data-filter-select><option value="">Every size</option>${[...SIZES, "One size"].map((option) => `<option value="${option}" ${size === option ? "selected" : ""}>${option}</option>`).join("")}</select></label>
      <label class="field catalog-select"><span>SORT BY</span><select name="sort" data-filter-select>${Object.entries(sorts).map(([key, text]) => `<option value="${key}" ${sort === key ? "selected" : ""}>${text}</option>`).join("")}</select></label>
      <label class="check-field"><input name="inStock" type="checkbox" value="1" data-filter-select ${params.get("inStock") === "1" ? "checked" : ""}>In stock only</label>
    </form><div class="catalog-meta"><span>${count ? `Showing ${(page - 1) * 8 + 1}-${Math.min(page * 8, count)} of ${count} pieces` : "No pieces found"}${query ? ` for "${esc(query)}"` : ""}</span>${link("/collections", "Clear filters", "text-link")}</div>
    <div class="product-grid">${shown.length ? shown.map(productCard).join("") : emptyState("Nothing here just yet.", "Try another colour, size, or collection. Your next favourite might be one click away.", "/collections", "See all pieces", "search")}</div>
    ${pageCount > 1 ? `<nav class="section-end" aria-label="Product pages">${Array.from({ length: pageCount }, (_, i) => link(pageLink(i + 1), `${i + 1}`, `button ${i + 1 === page ? "" : "outline"} small`)).join(" ")}</nav>` : ""}
    <div style="height:65px"></div></div>`;
}

export function sizeOptions(product) {
  const sizes = Object.keys(product.stock);
  return `<fieldset><legend class="sr-only">Choose a size for ${esc(product.name)}</legend><div class="size-options">${sizes.map((size) => `<label class="size-option"><input type="radio" name="size" value="${esc(size)}" ${product.stock[size] === 0 ? "disabled" : ""} ${sizes.length === 1 && product.stock[size] > 0 ? "checked" : ""} required><span>${esc(size)}</span></label>`).join("")}</div></fieldset>`;
}

export function productPage(product, state, ui) {
  const products = productsFor(state);
  const accessory = products.find((item) => item.id === product.accessory);
  const mainArt = ui.galleryIndex === 1 ? { scene: true, detail: true } : { scene: true };
  const shownProduct = ui.galleryIndex === 2 ? { ...product, background: "#eeeae0" } : product;
  return `<div class="shell page-top">${breadcrumb(product.name, "collection")}<div class="product-layout"><div class="product-gallery">
    <div class="product-main-art" id="product-main-art" style="--product-bg:${product.background}">${garmentArt(shownProduct, { ...mainArt, decorative: false })}<button class="icon-button zoom-trigger" data-action="zoom" data-id="${product.id}" aria-label="Enlarge product illustration">${icon("zoom")}</button></div>
    <div class="gallery-thumbnails" role="group" aria-label="Product illustration views">${["Full illustration", "Fabric detail", "Neutral background"].map((label, i) => `<button class="gallery-thumbnail ${ui.galleryIndex === i ? "active" : ""}" data-action="gallery" data-index="${i}" data-id="${product.id}" aria-label="${label}" aria-pressed="${ui.galleryIndex === i}" style="--product-bg:${product.background}">${garmentArt(i === 2 ? { ...product, background: "#eeeae0" } : product, { scene: true, detail: i === 1 })}</button>`).join("")}</div>
    <p class="muted" style="font-size:var(--text-xs);margin-top:14px">Original demo illustrations. Replace with your own product photography.</p></div>
    <div class="product-info"><span class="eyebrow">${esc(collectionName(product.collection))}</span><h1>${esc(product.name)}</h1><p class="product-subtitle">${esc(product.subtitle)}</p><div class="product-price">${money(product.priceMinor)}<small>USD / sample pricing</small></div>
      <span class="eyebrow">The colour</span><div class="product-colour"><span class="colour-dot" style="--swatch:${product.color}"></span>${esc(product.colorName)}</div>
      ${available(product) ? `<form data-form="add-product"><input type="hidden" name="productId" value="${product.id}">
        <div class="option-label"><span>Select your size</span>${product.collection !== "scarves" ? '<button type="button" class="text-link" data-action="size-guide">Size guide</button>' : ""}</div>${sizeOptions(product)}<p class="size-feedback" data-size-feedback>Choose the size that feels like you.</p>
        ${accessory && available(accessory) ? `<label class="accessory-option"><input type="checkbox" name="accessory" value="${accessory.id}"><span>Add the ${esc(accessory.name)} scarf &nbsp; +${money(accessory.priceMinor)}<small>A matching, one-size finishing touch.</small></span></label>` : ""}
        <div class="purchase-row"><div class="quantity"><button type="button" data-action="product-quantity" data-delta="-1" aria-label="Decrease quantity">${icon("minus")}</button><input name="quantity" type="number" min="1" max="10" step="1" value="1" aria-label="Quantity" required><button type="button" data-action="product-quantity" data-delta="1" aria-label="Increase quantity">${icon("plus")}</button></div><button class="button" name="flow" value="bag">Add to your bag ${icon("plus")}</button></div>${errorSlot}
        <p class="purchase-note">${icon("lock")} Local preview only. No real purchase.</p>
      </form>` : `<div class="stock-notice"><h3>A little patience, a lovely piece.</h3><p>This sample is sold out. You can restock it in Admin preview, or preview the notification flow.</p><button class="button outline small" data-action="stock-alert" data-id="${product.id}">Preview stock notification</button></div>`}
      <div class="accordion"><details open><summary>The little details</summary><p>${esc(product.description)}<br><br><strong>Sample fabric:</strong> ${esc(product.fabric)}</p></details><details><summary>A little care goes a long way</summary><p>${esc(product.care)}</p></details><details><summary>Delivery & returns</summary><p>Demo shipping is $8, or free from $150. No goods are shipped. This sample uses $0 tax. ${link("/shipping", "Read the demo shipping notes.")} Real policies will be supplied by the store owner.</p></details></div>
      <div class="product-perks"><div>${icon("leaf")}Original sample design</div><div>${icon("box")}Free demo shipping $150+</div><div>${icon("heart")}Made to make it yours</div></div>
    </div></div>
    <section class="section" style="border-top:1px solid var(--line)"><div class="section-heading"><div><span class="eyebrow">A little more to love</span><h2>In good company.</h2></div>${arrowLink("/collections", "Explore everything")}</div><div class="product-grid">${products.filter((item) => item.id !== product.id && item.collection === product.collection).slice(0, 4).map(productCard).join("")}</div></section></div>`;
}

export function cartLines(state, controls = true) {
  return quoteCart(state).lines.map((line) => `<article class="cart-line">
    ${link(`/products/${line.product.slug}`, garmentArt(line.product), "cart-line-art").replace('class="cart-line-art"', `class="cart-line-art" style="--product-bg:${line.product.background}" aria-label="${esc(line.product.name)}"`)}
    <div class="cart-line-info"><div class="cart-line-heading"><h3>${link(`/products/${line.product.slug}`, esc(line.product.name))}</h3><span>${money(line.totalMinor)}</span></div><p>${esc(line.product.colorName)} / ${esc(line.size)}${controls ? "" : ` / Qty ${line.quantity}`}</p>
      ${controls ? `<div class="cart-line-controls"><div class="quantity"><button data-action="cart-quantity" data-id="${line.productId}" data-size="${esc(line.size)}" data-quantity="${line.quantity - 1}" aria-label="Decrease ${esc(line.product.name)} quantity" ${line.quantity <= 1 ? "disabled" : ""}>${icon("minus")}</button><output aria-label="Quantity">${line.quantity}</output><button data-action="cart-quantity" data-id="${line.productId}" data-size="${esc(line.size)}" data-quantity="${line.quantity + 1}" aria-label="Increase ${esc(line.product.name)} quantity" ${line.quantity >= Math.min(10, line.product.stock[line.size]) ? "disabled" : ""}>${icon("plus")}</button></div><button class="remove-button" data-action="remove-item" data-id="${line.productId}" data-size="${esc(line.size)}">Remove</button></div>` : ""}
      ${line.quantity > line.product.stock[line.size] ? '<p class="error-text">Availability changed. Reduce the quantity or remove this item.</p>' : ""}
    </div></article>`).join("");
}

export function totals(quote) {
  return `<div class="summary-totals"><div><span>Pieces subtotal</span><span>${money(quote.subtotalMinor)}</span></div><div><span>Demo shipping</span><span>${quote.shippingMinor ? money(quote.shippingMinor) : "On us"}</span></div><div><span>Demo tax</span><span>$0.00</span></div><div class="summary-total"><span>Total <small style="font-size:var(--text-xs)">USD</small></span><span>${money(quote.totalMinor)}</span></div></div>`;
}

export function shippingProgress(state) {
  const quote = quoteCart(state);
  return `<div class="shipping-progress">${quote.subtotalMinor >= FREE_SHIPPING ? "A little extra joy: your demo shipping is on us." : `You're ${money(FREE_SHIPPING - quote.subtotalMinor)} away from free demo shipping.`}<progress value="${Math.min(quote.subtotalMinor, FREE_SHIPPING)}" max="${FREE_SHIPPING}" aria-label="Progress toward free demo shipping"></progress></div>`;
}

export function bagDialog(state) {
  const quote = quoteCart(state);
  return `<div class="drawer-inner"><div class="dialog-top"><h2 id="dialog-title">Your lovely little bag <small>(${quote.count})</small></h2><button class="icon-button" data-action="close-dialog" aria-label="Close your bag">${icon("close")}</button></div>
    ${quote.count ? shippingProgress(state) : ""}<div class="drawer-body">${quote.count ? cartLines(state) : emptyState("Room for a favourite.", "A little something lovely is waiting for you.", "/collections", "Discover the collection", "bag", true)}</div>
    ${quote.count ? `<div class="drawer-foot"><div class="subtotal-row"><span>Subtotal</span><strong>${money(quote.subtotalMinor)}</strong></div><p>Sample USD pricing. Shipping shown at demo checkout. Nothing will be charged.</p>${quote.canCheckout ? arrowLink("/checkout", "Explore demo checkout", "button wide") : '<p class="error-text">Update unavailable items before continuing.</p>'}${link("/cart", "View your bag", "text-link")}</div>` : ""}
    <span class="sr-only" role="status" aria-live="polite">Your bag contains ${quote.count} pieces.</span></div>`;
}

function cartPage(state) {
  const quote = quoteCart(state);
  return `<div class="shell page-top">${breadcrumb("Your bag")}<header class="page-heading"><span class="eyebrow">A few good choices</span><h1>Your lovely little bag.</h1><p>Good company for the days ahead. This is a browser-local preview, not a real order.</p></header>
    ${quote.count ? `<div class="cart-layout"><div>${cartLines(state)}</div><aside class="panel summary"><h2>The little summary</h2>${shippingProgress(state)}${totals(quote)}${quote.canCheckout ? arrowLink("/checkout", "Explore demo checkout", "button wide") : '<p class="error-text">Please update unavailable items before checkout.</p>'}<p class="summary-note">Your sample data stays in this browser. No payment information is collected.</p></aside></div>` : emptyState("A little room for something lovely.", "Your bag is empty. Let's find a favourite.", "/collections", "Discover the collection", "bag")}</div>`;
}

function checkoutPage(url, state) {
  const orderId = url.searchParams.get("order");
  if (orderId) {
    const order = state.orders.find((item) => item.id === orderId);
    if (!order) return notFound("That demo order isn't here.", "Demo orders exist only in the browser that created them. No order was created by opening this URL.");
    return `<div class="shell"><section class="order-success"><div class="success-seal">${icon("check")}</div><span class="eyebrow">A little preview of a happy ending</span><h1>That looks lovely<br><em>on your day.</em></h1><p>Your demo order was saved in this browser. No payment was taken, no message was sent, and no parcel is on its way.</p><div class="panel"><div class="subtotal-row"><span>${esc(order.id)}</span><span class="status-badge ${order.status === "Refunded" ? "refunded" : ""}">${order.status}</span></div><p class="muted" style="font-size:var(--text-sm)">${niceDate(order.createdAt)} / Sample order</p>${order.lines.map((line) => `<div class="subtotal-row" style="font-size:var(--text-base);margin-top:16px"><span>${esc(line.name)} / ${esc(line.size)} / Qty ${line.quantity}</span><span>${money(line.priceMinor * line.quantity)}</span></div>`).join("")}${totals(order)}</div><div class="success-actions">${arrowLink("/collections", "Keep exploring", "button")}${link("/admin", "See the admin preview", "button outline")}</div></section></div>`;
  }
  const quote = quoteCart(state);
  if (!quote.lines.length) return `<div class="shell">${emptyState("First, find a favourite.", "Your bag is empty. Add a piece to try the simulated checkout.", "/collections", "Explore the collection", "bag")}</div>`;
  return `<div class="shell page-top">${breadcrumb("Demo checkout")}<header class="page-heading"><span class="eyebrow">Just a little preview</span><h1>Make it a lovely day.</h1></header><div class="checkout-layout"><div>
    <div class="demo-warning"><strong>No real purchase. No card details.</strong>This checkout creates a sample order in your browser only. The address below is fictional. Please do not enter personal or payment information.</div>
    <section class="panel"><h2>A sample delivery address</h2><div class="form-grid"><label class="field"><span>NAME</span><input value="Demo Guest" readonly></label><label class="field"><span>EMAIL</span><input value="guest@example.test" readonly></label><label class="field full-width"><span>ADDRESS</span><input value="123 Sample Lane, Preview City" readonly></label></div></section>
    <section class="panel"><h2>Try the checkout experience</h2><form data-form="checkout"><fieldset class="checkout-outcomes"><legend class="sr-only">Choose a simulated payment outcome</legend><label class="outcome-option"><input type="radio" name="outcome" value="approved" checked><span>Simulate a successful order<small>Save a demo receipt and update this browser's sample stock.</small></span></label><label class="outcome-option"><input type="radio" name="outcome" value="declined"><span>Simulate a declined payment<small>See the error path. Your bag and stock remain unchanged.</small></span></label></fieldset>
      ${quote.errors.map((message) => `<p class="error-text">${esc(message)}</p>`).join("")}<button class="button wide" ${quote.canCheckout ? "" : "disabled"}>Place demo order ${icon("arrow")}</button>${errorSlot}<p class="summary-note">This is not a payment gateway. Production checkout and server-side inventory are not implemented in this sample.</p></form></section>
    </div><aside class="panel summary"><h2>Your chosen pieces</h2>${cartLines(state, false)}${totals(quote)}${link("/cart", "Back to your bag", "text-link")}<p class="summary-note">Demo delivery: $8; free from $150. Sample tax: $0.</p></aside></div></div>`;
}

function adminPage(state) {
  const products = productsFor(state);
  const units = products.reduce((sum, product) => sum + Object.values(product.stock).reduce((total, quantity) => total + quantity, 0), 0);
  const revenue = state.orders.filter((order) => order.status !== "Refunded").reduce((sum, order) => sum + order.totalMinor, 0);
  return `<div class="shell page-top">${breadcrumb("Admin preview")}<div class="admin-top"><header class="page-heading"><span class="eyebrow">Behind the ${esc(BRAND_NAME)} edit</span><h1>Make it your own.</h1><p>See how a simple store dashboard could feel.</p></header><button class="button outline small" data-action="reset">${icon("undo")} Reset all demo data</button></div>
    <div class="demo-warning"><strong>Local admin preview - not a secure admin system.</strong>There is no login or server database. These controls change only sample prices, stock, and orders in this browser. Do not use this demo to store real customer or business data.</div>
    <div class="admin-stats"><div class="stat"><span class="eyebrow">Demo orders</span><strong>${state.orders.length}</strong></div><div class="stat"><span class="eyebrow">Sample order value</span><strong>${money(revenue)}</strong></div><div class="stat"><span class="eyebrow">Sample pieces in stock</span><strong>${units}</strong></div></div>
    <section class="admin-section"><h2>Your demo orders</h2>${state.orders.length ? `<div class="table-scroll"><table class="data-table"><thead><tr><th>Order</th><th>Date</th><th>Total</th><th>Status</th><th>Demo actions</th></tr></thead><tbody>${state.orders.map((order) => `<tr><td>${link(`/checkout?order=${order.id}`, esc(order.id), "text-link")}</td><td>${niceDate(order.createdAt)}</td><td>${money(order.totalMinor)}</td><td><span class="status-badge ${order.status === "Refunded" ? "refunded" : ""}">${order.status}</span></td><td><div class="order-actions">${order.status === "Placed" ? `<button data-action="fulfill-order" data-id="${order.id}" data-status="Packed">Mark packed</button>` : order.status === "Packed" ? `<button data-action="fulfill-order" data-id="${order.id}" data-status="Shipped">Mark shipped</button>` : ""}${order.status !== "Refunded" ? `<button data-action="refund-order" data-id="${order.id}">Simulate refund</button>` : '<span class="muted">No money moved</span>'}</div></td></tr>`).join("")}</tbody></table></div>` : emptyState("Your first demo order awaits.", "Choose a piece and try a successful demo checkout. The receipt will appear here.", "/collections", "Browse the collection", "box", true)}</section>
    <section class="admin-section"><div class="section-heading"><div><h2>The sample collection</h2></div><p>Open a piece to adjust its price and stock. Your edits also update the storefront.</p></div>
      ${products.map((product) => `<details class="inventory-item" id="inventory-${product.id}"><summary><div class="inventory-thumb" style="--product-bg:${product.background}">${garmentArt(product)}</div><div><h3>${esc(product.name)}</h3><p>${money(product.priceMinor)} / ${Object.values(product.stock).reduce((sum, quantity) => sum + quantity, 0)} pieces available</p></div><span>Edit sample ${icon("plus")}</span></summary><form class="inventory-form" data-form="inventory"><input type="hidden" name="productId" value="${product.id}"><label class="field price-field"><span>PRICE (USD)</span><input name="price" type="number" min="1" max="10000" step=".01" required value="${(product.priceMinor / 100).toFixed(2)}"></label>${Object.entries(product.stock).map(([size, quantity]) => `<label class="field"><span>${esc(size)} STOCK</span><input name="stock-${esc(size)}" type="number" min="0" max="100" step="1" required value="${quantity}"></label>`).join("")}<div class="inventory-save"><button class="button small">Save demo changes</button>${errorSlot}</div></form></details>`).join("")}
    </section></div>`;
}

const information = {
  "/about": {
    eyebrow: `A little about ${BRAND_NAME}`,
    title: `The ${BRAND_NAME} story.`,
    intro: `${BRAND} is presented here as an original, interactive storefront demo. A warm palette, illustrated garments, a playful product showcase, and a real working shopping journey - without any real shopping.`,
    sections: [
      ["An original starting point", `The name ${BRAND} was supplied by the owner. Every garment illustration is drawn in SVG code; products, descriptions, and prices remain sample content. No photography, catalogue, theme code, or logo was copied from the reference store.`],
      ["A little you can explore", "Browse twelve sample pieces, filter by size or colour name, build a bag, and simulate checkout. In Admin preview, adjust prices and inventory, or move a sample order through fulfilment."],
      ["What comes next", "Your own branding, product photography, and product information will make this feel like your business. The companion blueprint describes the separate work needed for a database, authenticated admin, real payment provider, emails, and production deployment."],
    ],
  },
  "/shipping": {
    eyebrow: "For the journey ahead", title: "A note on delivery.",
    intro: "This demonstration does not ship any goods. These sample shipping rules exist only to let you explore the bag and checkout experience.",
    sections: [["Sample shipping", "The demo charges $8 for orders below $150 and $0 from $150. Prices are shown in USD. Demo tax is $0; that is not a statement about your actual tax obligations."], ["Your future policy", "Selling countries, shipping rates, delivery timelines, taxes, and fulfilment partners must be configured and approved for the real business before launch."]],
  },
  "/returns": {
    eyebrow: "A little peace of mind", title: "Room to get it right.",
    intro: "No real purchases are possible in this demonstration, so there are no actual returns or refunds.",
    sections: [["Try the refund preview", "Admin preview can mark a sample order as refunded. No payment provider is contacted and no money moves. Refunding a demo order does not automatically put its items back into stock."], ["For a live store", "Your real returns window, eligibility, return address, shipping responsibility, and refund terms will need to be supplied and approved before launch. This page is not a legal returns policy."]],
  },
  "/privacy": {
    eyebrow: "Small details, honestly explained", title: "Your browser. Your preview.",
    intro: "This local sample stores its shopping bag, demo orders, price edits, and stock edits in your browser's localStorage under the key studio-store-demo-v1.",
    sections: [["What is not collected", "Checkout uses a fixed fictional guest and address. There are no card fields, analytics, remote images, external font requests, trackers, or external API calls. Contact and newsletter forms do not store or send the text you enter."], ["Clear the sample", "Use Reset demo to remove only this demo's saved browser data. The historical storage key is retained so your existing bag and orders survive the brand-name change. Different browsers or local server addresses have separate data."], ["Not a production privacy policy", "A real store needs an owner-approved privacy and retention policy, authenticated systems, and appropriate consent and data-protection controls. Do not use this prototype to collect real customer information."]],
  },
  "/terms": {
    eyebrow: "A clear little agreement", title: "This is a demonstration.",
    intro: `${BRAND} is presented here as a local storefront preview. Products, prices, stock counts, claims, and order statuses are sample content only.`,
    sections: [["No transactions", "Adding items, placing a demo order, or simulating a refund does not enter a purchase agreement, move money, send an email, or arrange a shipment."], ["Local use only", "The bundled server listens on 127.0.0.1. The admin preview is intentionally unauthenticated and browser-local. Do not deploy this demo publicly as a working commerce site."], ["Your real business", "Replace this placeholder with terms reviewed for your actual business before launching a production store. The planning documents describe additional implementation and approval gates."]],
  },
};

function infoPage(path) {
  if (path === "/faq") return `<section class="reading-page"><span class="eyebrow">A little help along the way</span><h1>Your questions,<br>with care.</h1><p>This preview lets you explore the experience of a small online store. Here is how it works.</p>${faqList()}</section>`;
  if (path === "/contact") return `<section class="reading-page"><span class="eyebrow">Say a little hello</span><h1>A note to ${esc(BRAND_NAME)}.</h1><p>A preview of your future contact page. Please use made-up information: this form does not save or send messages.</p><form data-form="contact"><div class="form-grid"><label class="field"><span>YOUR NAME</span><input name="name" placeholder="Demo Guest" required maxlength="100"></label><label class="field"><span>EMAIL ADDRESS</span><input name="email" type="email" placeholder="guest@example.test" required maxlength="254"></label><label class="field full-width"><span>YOUR NOTE</span><textarea name="message" placeholder="Try a sample message..." required maxlength="2000"></textarea></label></div><button class="button">Preview message ${icon("arrow")}</button>${errorSlot}<p class="summary-note" data-form-feedback role="status"></p></form></section>`;
  const info = information[path];
  return `<article class="reading-page"><span class="eyebrow">${esc(info.eyebrow)}</span><h1>${esc(info.title)}</h1><p>${esc(info.intro)}</p>${info.sections.map(([heading, text]) => `<h2>${esc(heading)}</h2><p>${esc(text)}</p>`).join("")}${arrowLink("/collections", "Back to the collection", "text-link")}</article>`;
}

export function emptyState(title, text, href, buttonText, symbol = "bag", compact = false) {
  return `<div class="empty-state ${compact ? "compact" : ""}">${icon(symbol)}<h2>${esc(title)}</h2><p>${esc(text)}</p>${arrowLink(href, buttonText, "button outline")}</div>`;
}

export function notFound(title = "A little off the beaten path.", description = "We couldn't find that page. Let's take you somewhere lovely.") {
  return `<div class="shell error-page"><span class="eyebrow">Not found / 404</span><h1>${esc(title)}</h1><p>${esc(description)}</p>${arrowLink("/collections", "Back to the collection", "button")}</div>`;
}

export function page(url, state, ui) {
  const path = url.pathname.replace(/\/$/, "") || "/";
  if (path === "/" || path === "/index.html") return { title: "Beautifully everyday", html: home(state, ui) };
  if (path === "/collections") return { title: "The collection", html: catalog(url, state) };
  const match = path.match(/^\/products\/([^/]+)$/);
  if (match) {
    const product = productsFor(state).find((item) => item.slug === match[1]);
    return { title: product?.name || "Piece not found", html: product ? productPage(product, state, ui) : notFound() };
  }
  if (path === "/cart") return { title: "Your bag", html: cartPage(state) };
  if (path === "/checkout") return { title: "Demo checkout", html: checkoutPage(url, state) };
  if (path === "/admin") return { title: "Local admin preview", html: adminPage(state) };
  if (Object.hasOwn(information, path) || ["/faq", "/contact"].includes(path)) return { title: information[path]?.title || (path === "/contact" ? "Contact" : "Your questions"), html: infoPage(path) };
  return { title: "Page not found", html: notFound() };
}


//-- views.test.mjs
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { BRAND, BRAND_NAME, PRODUCTS } from "../public/lib/catalog.js";
import { initialState, applyAction } from "../public/lib/commerce.js";
import { header, footer, page, bagDialog, mobileNavigation, navigationIsActive } from "../public/lib/views.js";
import { garmentArt } from "../public/lib/art.js";

const ui = { heroIndex: 0, homeFilter: "all", galleryIndex: 0 };
const render = (path, state = initialState()) => page(new URL(path, "http://127.0.0.1:4173"), state, ui);

describe("demo page rendering", () => {
  it("uses Dastoor as the primary brand and by TK as its secondary signature", () => {
    assert.equal(BRAND, "Dastoor by TK");
    assert.equal(BRAND_NAME, "Dastoor");
    for (const html of [header(initialState()), footer()]) {
      assert.match(html, /class="wordmark" aria-label="Dastoor by TK home"/);
      assert.match(html, /class="wordmark__name">Dastoor<\/span>/);
      assert.match(html, /class="wordmark__signature">by <strong>TK<\/strong>/);
      assert.doesNotMatch(html, /Studio Store|STUDIO/);
    }
    for (const path of ["/", "/about", "/contact", "/terms", "/admin"]) {
      assert.match(render(path).html, /Dastoor/);
      assert.doesNotMatch(render(path).html, /Studio Store|STUDIO/);
    }
  });
  it("renders every promised public route with content and no undefined fields", () => {
    for (const path of ["/", "/collections", "/cart", "/checkout", "/admin", "/about", "/contact", "/faq", "/shipping", "/returns", "/privacy", "/terms", ...PRODUCTS.map((product) => `/products/${product.slug}`)]) {
      const result = render(path);
      assert.ok(result.title.length > 2, path);
      assert.ok(result.html.length > 200, path);
      assert.doesNotMatch(result.html, /undefined|NaN/, path);
    }
  });
  it("renders hero controls and explicit no-payment messaging", () => {
    const html = header(initialState()) + render("/").html + footer();
    assert.match(html, /hero-prev/);
    assert.match(html, /hero-next/);
    assert.match(html, /NO REAL PAYMENTS/);
    assert.match(html, /Admin preview/);
  });
  it("uses shared theme surfaces without retaining tiny inline text overrides", () => {
    const home = render("/").html;
    for (const token of ["--stage-bg", "--accent-wash", "--mist"]) {
      assert.ok(home.includes(`--tile-bg:var(${token})`));
    }
    for (const path of ["/", "/collections", "/products/terra-set", "/checkout", "/admin"]) {
      assert.doesNotMatch(render(path).html, /font-size:\s*(?:[0-9]|1[01])px/);
    }
  });
  it("marks the hero and shopping cards for progressive pointer effects", () => {
    const html = render("/").html;
    assert.match(html, /id="hero-stage"[^>]*data-motion-surface="hero"[^>]*aria-roledescription="carousel"/);
    assert.equal((html.match(/data-motion-surface="collection"/g) || []).length, 3);
    assert.equal((html.match(/class="collection-art"/g) || []).length, 3);
    assert.equal((html.match(/data-motion-surface="product"/g) || []).length, 4);
    assert.match(html, /aria-label="Choose a featured look"/);
  });
  it("paginates the twelve demo products into eight then four cards", () => {
    assert.equal((render("/collections").html.match(/class="product-card/g) || []).length, 8);
    assert.equal((render("/collections?page=2").html.match(/class="product-card/g) || []).length, 4);
  });
  it("escapes arbitrary search text and produces a meaningful empty state", () => {
    const html = render(`/collections?q=${encodeURIComponent('<script>alert("x")</script>')}`).html;
    assert.doesNotMatch(html, /<script>/);
    assert.match(html, /&lt;script&gt;/);
    assert.match(html, /Nothing here just yet/);
  });
  it("does not create an order when a confirmation URL is fabricated", () => {
    const state = initialState();
    const html = render("/checkout?order=DEMO-123456ABCDEF", state).html;
    assert.match(html, /No order was created/);
    assert.equal(state.orders.length, 0);
  });
  it("uses a fixed fictional address and never exposes card fields", () => {
    const state = applyAction(initialState(), { type: "cart/add", productId: "terra-set", size: "S", quantity: 1 }).state;
    const html = render("/checkout", state).html;
    assert.match(html, /guest@example.test/);
    assert.match(html, /value="declined"/);
    assert.match(html, /Place demo order/);
    assert.doesNotMatch(html, /name="(card|cvv|pan|expiry)"/);
  });
  it("shows clear local-only admin and empty bag states", () => {
    assert.match(render("/admin").html, /not a secure admin system/);
    assert.match(render("/admin").html, /no login or server database/);
    assert.match(bagDialog(initialState()), /Room for a favourite/);
  });
  it("produces unique original artwork definitions without remote image references", () => {
    const first = garmentArt(PRODUCTS[0]);
    const second = garmentArt(PRODUCTS[0]);
    const id = first.match(/id="([^"]+)"/)[1];
    assert.ok(!second.includes(`id="${id}"`));
    assert.doesNotMatch(first, /<image|https:\/\//);
    assert.match(first, /-weave"/);
    assert.match(first, /-cloth"/);
    assert.match(first, /stroke-dasharray="1 7"/);
    assert.match(first, /radialGradient[^>]*-skin"/);
  });
  it("reports an unknown product with a not-found view", () => {
    assert.match(render("/products/nonexistent").html, /Not found/);
  });
});

describe("navigation selection and accessibility", () => {
  const desktopKeys = ["collection", "new", "story"];
  const mobileKeys = ["all", "new", "sets", "dresses", "scarves", "story", "contact", "admin"];
  const cases = [
    ["/", null, null],
    ["/collections", "collection", "all"],
    ["/collections/?collection=all", "collection", "all"],
    ["/collections?collection=unknown", "collection", "all"],
    ["/collections?collection=sets&size=S", "collection", "sets"],
    ["/collections?collection=dresses", "collection", "dresses"],
    ["/collections?collection=scarves", "collection", "scarves"],
    ["/collections?sort=new", "new", "new"],
    ["/collections?collection=sets&sort=new", "new", "new"],
    ["/products/terra-set?sort=new", "collection", "all"],
    ["/about/?sort=new", "story", "story"],
    ["/contact", null, "contact"],
    ["/admin", null, "admin"],
    ["/cart", null, null],
  ];
  for (const [path, desktop, mobile] of cases) {
    it(`selects the correct navigation item for ${path}`, () => {
      const url = new URL(path, "http://127.0.0.1:4173");
      assert.deepEqual(desktopKeys.filter((key) => navigationIsActive(key, url)), desktop ? [desktop] : []);
      assert.deepEqual(mobileKeys.filter((key) => navigationIsActive(key, url)), mobile ? [mobile] : []);
    });
  }
  it("exposes a single current page per navigation group and hides decorative hints", () => {
    const url = new URL("http://127.0.0.1:4173/collections?sort=new");
    for (const html of [header(initialState(), url), mobileNavigation(url)]) {
      assert.equal((html.match(/aria-current="page"/g) || []).length, 1);
      assert.match(html, /data-nav-key="new"[^>]*class="nav-link is-active"[^>]*aria-current="page"/);
      assert.match(html, /class="nav-link__hint" aria-hidden="true"/);
      assert.match(html, /nav-link__icon/);
    }
  });
  it("marks the collection as a parent location on product pages", () => {
    const url = new URL("http://127.0.0.1:4173/products/terra-set");
    assert.match(header(initialState(), url), /data-nav-key="collection"[^>]*aria-current="location"/);
    assert.match(mobileNavigation(url), /data-nav-key="all"[^>]*aria-current="location"/);
  });
  it("identifies header controls as native-dialog triggers", () => {
    const html = header(initialState());
    assert.equal((html.match(/data-dialog-trigger aria-haspopup="dialog" aria-controls="dialog" aria-expanded="false"/g) || []).length, 3);
    assert.match(mobileNavigation(new URL("http://localhost/")), /aria-label="Mobile navigation"/);
  });
});




  
