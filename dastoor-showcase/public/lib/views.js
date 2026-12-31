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
        <div class="footer-links"><h3>A little help</h3>${link("/checkout?history=1", "My demo orders")}${link("/contact", `Contact ${esc(BRAND_NAME)}`)}${link("/shipping", "Shipping")}${link("/returns", "Returns & exchanges")}${link("/faq", "Your questions")}</div>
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
    return `<section class="hero shell"><div class="hero-copy">
<!--<span class="eyebrow">The everyday edit / No. 01</span>-->
<h1>Simple pieces.<br><em>Beautiful days.</em></h1><p>Easy silhouettes. Thoughtful details. Pieces that feel a little more like you.</p><div class="hero-actions">${arrowLink("/collections", "Discover the collection", "button")}${link("/about", "A little about us", "text-link")}</div><div class="hero-footnote">${icon("leaf")} An imagined collection. A real little possibility.</div></div>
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
    <details><summary>Will my bag stay when I come back?</summary><p>Your bag and demo orders are saved in the local server database and associated with an HttpOnly session cookie. Return using the same browser and address before the session expires. Product prices and inventory are shared across sessions.</p></details>
    <details><summary>What does delivery cost in the sample?</summary><p>The sample uses USD pricing, $8 demo delivery, and free demo delivery from $150. Sample tax is $0. These are illustrations, not real shipping or tax policies.</p></details>
    <details><summary>Can I change products and inventory?</summary><p>Sign in through the protected admin page to change sample prices and stock, view orders, or simulate fulfilment and refunds. An operator must provision the admin account from the command line; there is no public registration.</p></details></div>`;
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
    return `<div class="shell page-top">${breadcrumb("Your bag")}<header class="page-heading"><span class="eyebrow">A few good choices</span><h1>Your lovely little bag.</h1><p>Your session's bag is saved on the local server. Prices and availability are rechecked before a demo order is created.</p></header>
    ${quote.count ? `<div class="cart-layout"><div>${cartLines(state)}</div><aside class="panel summary"><h2>The little summary</h2>${shippingProgress(state)}${totals(quote)}${quote.canCheckout ? arrowLink("/checkout", "Explore demo checkout", "button wide") : '<p class="error-text">Please update unavailable items before checkout.</p>'}<p class="summary-note">Your session cookie identifies this saved bag. No payment information is collected.</p></aside></div>` : emptyState("A little room for something lovely.", "Your bag is empty. Let's find a favourite.", "/collections", "Discover the collection", "bag")}</div>`;
}

function checkoutPage(url, state) {
    if (url.searchParams.get("history") === "1") {
        return `<section class="shell page-top"><header class="page-heading"><span class="eyebrow">Your recent visits</span><h1>A little order history.</h1><p>The latest orders available to this session, saved on the local server. Administrators can see all recent demo orders. No payments or shipments are real.</p><button class="button outline small" data-action="refresh-data">Refresh order status</button></header>
      ${state.orders.length ? `<div class="order-history-list">${state.orders.map((order) => `<article class="panel order-history-card"><div><span class="eyebrow">${niceDate(order.createdAt)}</span><h2>${esc(order.id)}</h2><p class="muted">${order.lines.reduce((sum, line) => sum + line.quantity, 0)} pieces / ${money(order.totalMinor)}</p></div><div><span class="status-badge ${order.status === "Refunded" ? "refunded" : ""}">${order.status}</span>${arrowLink(`/checkout?order=${order.id}`, "View receipt", "text-link")}</div></article>`).join("")}</div>` : emptyState("Your first order awaits.", "Try a simulated checkout to see your saved receipt and fulfilment status here.", "/collections", "Explore the collection", "box")}</section>`;
    }
    const orderId = url.searchParams.get("order");
    if (orderId) {
        const order = state.orders.find((item) => item.id === orderId);
        if (!order) return notFound("That demo order isn't here.", "This order is not available to your current session. No order was created by opening this URL.");
        return `<div class="shell"><section class="order-success"><div class="success-seal">${icon("check")}</div><span class="eyebrow">A little preview of a happy ending</span><h1>That looks lovely<br><em>on your day.</em></h1><p>Your demo order was saved in the local database. No payment was taken, no message was sent, and no parcel is on its way.</p><div class="panel"><div class="subtotal-row"><span>${esc(order.id)}</span><span class="status-badge ${order.status === "Refunded" ? "refunded" : ""}">${order.status}</span></div><p class="muted" style="font-size:var(--text-sm)">${niceDate(order.createdAt)} / Sample order</p>${order.lines.map((line) => `<div class="subtotal-row" style="font-size:var(--text-base);margin-top:16px"><span>${esc(line.name)} / ${esc(line.size)} / Qty ${line.quantity}</span><span>${money(line.priceMinor * line.quantity)}</span></div>`).join("")}${totals(order)}</div><div class="success-actions">${arrowLink("/collections", "Keep exploring", "button")}${link("/admin", "Open protected admin", "button outline")}</div></section></div>`;
    }
    const quote = quoteCart(state);
    if (!quote.lines.length) return `<div class="shell">${emptyState("First, find a favourite.", "Your bag is empty. Add a piece to try the simulated checkout.", "/collections", "Explore the collection", "bag")}</div>`;
    return `<div class="shell page-top">${breadcrumb("Demo checkout")}<header class="page-heading"><span class="eyebrow">Just a little preview</span><h1>Make it a lovely day.</h1></header><div class="checkout-layout"><div>
    <div class="demo-warning"><strong>No real purchase. No card details.</strong>This checkout creates a sample order on the local backend. The address below is fictional. Please do not enter personal or payment information.</div>
    <section class="panel"><h2>A sample delivery address</h2><div class="form-grid"><label class="field"><span>NAME</span><input value="Demo Guest" readonly></label><label class="field"><span>EMAIL</span><input value="guest@example.test" readonly></label><label class="field full-width"><span>ADDRESS</span><input value="123 Sample Lane, Preview City" readonly></label></div></section>
    <section class="panel"><h2>Try the checkout experience</h2><form data-form="checkout"><fieldset class="checkout-outcomes"><legend class="sr-only">Choose a simulated payment outcome</legend><label class="outcome-option"><input type="radio" name="outcome" value="approved" checked><span>Simulate a successful order<small>Save a receipt and update shared inventory in one database transaction.</small></span></label><label class="outcome-option"><input type="radio" name="outcome" value="declined"><span>Simulate a declined payment<small>See the error path. Your bag and stock remain unchanged.</small></span></label></fieldset>
      ${quote.errors.map((message) => `<p class="error-text">${esc(message)}</p>`).join("")}<button class="button wide" ${quote.canCheckout ? "" : "disabled"}>Place demo order ${icon("arrow")}</button>${errorSlot}<p class="summary-note">The server checks prices and stock. This is still a payment simulation, not a live gateway; no money moves.</p></form></section>
    </div><aside class="panel summary"><h2>Your chosen pieces</h2>${cartLines(state, false)}${totals(quote)}${link("/cart", "Back to your bag", "text-link")}<p class="summary-note">Demo delivery: $8; free from $150. Sample tax: $0.</p></aside></div></div>`;
}

function adminPage(state, admin = { authenticated: false, configured: false }) {
    if (!admin.authenticated) {
        return `<section class="reading-page"><span class="eyebrow">${esc(BRAND)} / Private workspace</span><h1>Your store,<br>behind the scenes.</h1><p>Sign in to manage shared inventory, prices, and demo orders. All changes are authorized by the server.</p>
      ${admin.configured ? `<form data-form="admin-login" class="panel"><h2>Administrator sign in</h2><div class="form-grid">
        <label class="field full-width"><span>USERNAME</span><input name="username" autocomplete="username" required></label>
        <label class="field full-width"><span>PASSWORD</span><input name="password" type="password" autocomplete="current-password" required maxlength="1024"></label>
        </div><button type="button" class="text-link password-toggle" data-action="toggle-password" aria-pressed="false">Show password</button><button class="button wide">Sign in ${icon("lock")}</button>${errorSlot}</form>` : `<div class="demo-warning"><strong>Admin setup is required.</strong>In the demo directory, run <code>npm run admin:setup</code> to provision your account privately. No default password or public signup is available.</div><button class="button outline" data-action="refresh-data">Check setup status</button>`}
      <p class="summary-note">Local development backend only. Real payments, email, and production deployment are not enabled.</p></section>`;
    }
    const products = productsFor(state);
    const units = products.reduce((sum, product) => sum + Object.values(product.stock).reduce((total, quantity) => total + quantity, 0), 0);
    const revenue = state.orders.filter((order) => order.status !== "Refunded").reduce((sum, order) => sum + order.totalMinor, 0);
    return `<div class="shell page-top">${breadcrumb("Protected admin")}<div class="admin-top"><header class="page-heading"><span class="eyebrow">Behind the ${esc(BRAND_NAME)} edit</span><h1>Make it your own.</h1><p>Signed in as ${esc(admin.username || "administrator")}. Changes are stored in the local database.</p></header><div class="admin-toolbar"><button class="button outline small" data-action="refresh-data">Refresh data</button><button class="button outline small" data-action="admin-logout">Sign out</button><button class="text-link" data-action="reset">${icon("undo")} Reset shared demo data</button></div></div>
    <div class="demo-warning"><strong>Protected local admin / simulated payments.</strong>Prices, inventory, and orders are shared server data. Administrative changes require an authenticated session. This remains a local development store, not a production payment system.</div>
    <div class="admin-stats"><div class="stat"><span class="eyebrow">Demo orders</span><strong>${state.orders.length}</strong></div><div class="stat"><span class="eyebrow">Sample order value</span><strong>${money(revenue)}</strong></div><div class="stat"><span class="eyebrow">Sample pieces in stock</span><strong>${units}</strong></div></div>
    <section class="admin-section"><h2>Your demo orders</h2>${state.orders.length ? `<div class="table-scroll"><table class="data-table"><thead><tr><th>Order</th><th>Date</th><th>Total</th><th>Status</th><th>Demo actions</th></tr></thead><tbody>${state.orders.map((order) => `<tr><td>${link(`/checkout?order=${order.id}`, esc(order.id), "text-link")}</td><td>${niceDate(order.createdAt)}</td><td>${money(order.totalMinor)}</td><td><span class="status-badge ${order.status === "Refunded" ? "refunded" : ""}">${order.status}</span></td><td><div class="order-actions">${order.status === "Placed" ? `<button data-action="fulfill-order" data-id="${order.id}" data-status="Packed">Mark packed</button>` : order.status === "Packed" ? `<button data-action="fulfill-order" data-id="${order.id}" data-status="Shipped">Mark shipped</button>` : ""}${order.status !== "Refunded" ? `<button data-action="refund-order" data-id="${order.id}">Simulate refund</button>` : '<span class="muted">No money moved</span>'}</div></td></tr>`).join("")}</tbody></table></div>` : emptyState("Your first demo order awaits.", "Choose a piece and try a successful demo checkout. The receipt will appear here.", "/collections", "Browse the collection", "box", true)}</section>
    <section class="admin-section"><div class="section-heading"><div><h2>The sample collection</h2></div><p>Open a piece to adjust its price and stock. Your edits also update the storefront.</p></div>
      ${products.map((product) => `<details class="inventory-item" id="inventory-${product.id}"><summary><div class="inventory-thumb" style="--product-bg:${product.background}">${garmentArt(product)}</div><div><h3>${esc(product.name)}</h3><p>${money(product.priceMinor)} / ${Object.values(product.stock).reduce((sum, quantity) => sum + quantity, 0)} pieces available</p></div><span>Edit sample ${icon("plus")}</span></summary><form class="inventory-form" data-form="inventory"><input type="hidden" name="productId" value="${product.id}"><label class="field price-field"><span>PRICE (USD)</span><input name="price" type="number" min="1" max="10000" step=".01" required value="${(product.priceMinor / 100).toFixed(2)}"></label>${Object.entries(product.stock).map(([size, quantity]) => `<label class="field"><span>${esc(size)} STOCK</span><input name="stock-${esc(size)}" type="number" min="0" max="100" step="1" required value="${quantity}"></label>`).join("")}<div class="inventory-save"><button class="button small">Save demo changes</button>${errorSlot}</div></form></details>`).join("")}
    </section></div>`;
}

const information = {
    "/about": {
        eyebrow: `A little about ${BRAND_NAME}`,
        title: `Beyond the Lines They Drew`,
        intro: `Every woman has a story. A story of dreams, choices, courage, and becoming who she truly wants to be.
         But somewhere along the way, the world draws a Daayra around her. \n
                At ${BRAND}, we believe she was never meant to live within those lines.
                It was born from a simple belief: a woman should never have to fit into a definition someone else created for her.
                She can be graceful and fearless. Traditional and unconventional. Soft and strong. Because her identity is hers to define.`,
        sections: [
            ["More Than What She Wears", `To us, clothing is more than fabric, colours, and silhouettes.
            It's an expression of individuality, confidence, and freedom.
            ${BRAND} celebrates the woman who embraces every side of herself, who dresses for her own happiness, and who refuses to let expectations define her possibilities.
            Elegance isn't about fitting in. It's about being unapologetically yourself.`],

            ["Our Beginning", `${BRAND} is taking its first steps.`],
            ["What comes next", "Our vision extends beyond this preview: to build a clothing brand that celebrates individuality, confidence, and self-expression.\n" +
            "Because Daayra isn't about the boundaries around her. It's about the woman who exists beyond them"],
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
        intro: "Carts, sample orders, stock, prices, and administrator credentials are stored on this computer in a local SQLite database. An HttpOnly session cookie identifies your cart; passwords and session tokens are stored as hashes rather than plaintext.",
        sections: [["What is not collected", "Checkout uses a fixed fictional guest and address. No card fields, analytics, external font requests, trackers, or payment services are used. Contact and newsletter forms remain previews and do not save or send their contents."], ["Your session", "Visitors can see only their own orders; authenticated administrators can manage shared store data. Clearing cookies or letting a session expire removes access to that visitor session, but does not delete database records."], ["Legacy browser data", "Data from the earlier browser-only version is not automatically imported or deleted. Its old localStorage key is retained untouched. Global sample-data reset is restricted to administrators."], ["Not a production privacy policy", "Use fictional data only. A public launch requires approved retention policies, HTTPS hosting, payment/email integrations, operational controls, and further security review."]],
    },
    "/terms": {
        eyebrow: "A clear little agreement", title: "This is a demonstration.",
        intro: `${BRAND} is presented here as a local storefront preview. Products, prices, stock counts, claims, and order statuses are sample content only.`,
        sections: [["No transactions", "Adding items, placing a demo order, or simulating a refund does not enter a purchase agreement, move money, send an email, or arrange a shipment."], ["Local use only", "The bundled server listens on 127.0.0.1 and persists sample data in SQLite. Admin access requires a privately provisioned account. Do not expose this local development system as a production commerce service."], ["Your real business", "Replace this placeholder with terms reviewed for your actual business before launching a production store. The planning documents describe additional implementation and approval gates."]],
    },
};
//bold daayra for info page
function formatInfoText(text, path) {
    const safeText = esc(text);

    if (path === "/about") {
        return safeText.replace(
            /\bdaayra\b/gi,
            (match) => `<strong><em>${match}</em></strong>`
        );
    }

    return safeText;
}

function infoPage(path) {
    if (path === "/faq") return `<section class="reading-page"><span class="eyebrow">A little help along the way</span><h1>Your questions,<br>with care.</h1><p>This preview lets you explore the experience of a small online store. Here is how it works.</p>${faqList()}</section>`;
    if (path === "/contact") return `<section class="reading-page"><span class="eyebrow">Say a little hello</span><h1>A note to ${esc(BRAND_NAME)}.</h1><p>A preview of your future contact page. Please use made-up information: this form does not save or send messages.</p><form data-form="contact"><div class="form-grid"><label class="field"><span>YOUR NAME</span><input name="name" placeholder="Demo Guest" required maxlength="100"></label><label class="field"><span>EMAIL ADDRESS</span><input name="email" type="email" placeholder="guest@example.test" required maxlength="254"></label><label class="field full-width"><span>YOUR NOTE</span><textarea name="message" placeholder="Try a sample message..." required maxlength="2000"></textarea></label></div><button class="button">Preview message ${icon("arrow")}</button>${errorSlot}<p class="summary-note" data-form-feedback role="status"></p></form></section>`;
    const info = information[path];
    return `<article class="reading-page">
    <span class="eyebrow">${esc(info.eyebrow)}</span>
    <h1>${esc(info.title)}</h1>

    <p>${formatInfoText(info.intro, path)}</p>

    ${info.sections.map(([heading, text]) => `
        <h2>${esc(heading)}</h2>
        <p>${formatInfoText(text, path)}</p>
    `).join("")}

    ${arrowLink("/collections", "Back to the collection", "text-link")}
</article>`;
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
    if (path === "/admin") return { title: "Protected admin", html: adminPage(state, ui.admin) };
    if (Object.hasOwn(information, path) || ["/faq", "/contact"].includes(path)) return { title: information[path]?.title || (path === "/contact" ? "Contact" : "Your questions"), html: infoPage(path) };
    return { title: "Page not found", html: notFound() };
}