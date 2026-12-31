// ----public/lib/art.js
import { escapeHtml } from "./utils.js";

let serial = 0;

export function garmentArt(product, { scene = false, detail = false, decorative = true } = {}) {
    if (product.image) {
        const imageUrl = new URL(product.image, window.location.origin);

        if (!["http:", "https:"].includes(imageUrl.protocol)) {
            throw new Error("Unsupported image URL");
        }

        return `
      <img
        src="${escapeHtml(imageUrl.href)}"
        alt="${decorative ? "" : escapeHtml(product.name)}"
        class="garment-art garment-photo"
        loading="${scene ? "eager" : "lazy"}"
        decoding="async"
      />
    `;
    }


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
















