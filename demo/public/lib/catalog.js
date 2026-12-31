// public/lib/catalog.js

export const BRAND_NAME = "Daayra";
export const BRAND_DESIGNER = "TanyaK";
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
    make(
        "terra-set",
        "Terra",
        "sets",
        9800,
        "#a44d39",
        "#e5b789",
        "#efdfd3",
        "botanical",
        {
            image: "/images/unsplash1.jpg",
            colorName: "Warm terracotta",
            subtitle: "The everyday, a little warmer.",
            bestSeller: true,
            newArrival: true,
            description:
                "Meet your slow-morning-to-sunset set. A warm terracotta tunic, an airy straight-leg trouser, and a botanical print that feels like a little garden of your own.",
            stock: stock([3, 8, 6, 4, 0]),
            accessory: "sandstone-scarf",
        }
    ),
    make("sage-story", "Sage Story", "sets", 11200, "#65765d", "#d8d4ac", "#e3e7da", "sprig", {
        image: "/images/unsplash2.jpg",
        colorName: "Soft sage",
        subtitle: "A breath of fresh air.",
        bestSeller: true,
        newArrival: true,
        accessory: "sandstone-scarf",
    }),

    make("quiet-rose", "Quiet Rose", "dresses", 10400, "#b87d83", "#efd4c3", "#f0e0dd", "flower", {
        image: "/images/unsplash3.jpg",
        colorName: "Dusty rose",
        subtitle: "Softness is a state of mind.",
        bestSeller: true,
        fabric: "Illustrated soft woven cotton",
        accessory: "petal-scarf",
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

