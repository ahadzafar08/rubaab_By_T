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
            image: "https://images.unsplash.com/photo-1693987646050-5ea9c7d40abd?q=80&w=735&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D",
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
        image: "https://images.unsplash.com/photo-1693991026228-8a33949a6870?q=80&w=735&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D",
        colorName: "Soft sage",
        subtitle: "A breath of fresh air.",
        bestSeller: true,
        newArrival: true,
        accessory: "sandstone-scarf",
    }),

    make("quiet-rose", "Quiet Rose", "dresses", 10400, "#b87d83", "#efd4c3", "#f0e0dd", "flower", {
        image: "https://images.unsplash.com/photo-1693989241284-b1bc01263135?q=80&w=735&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D",
        colorName: "Dusty rose",
        subtitle: "Softness is a state of mind.",
        bestSeller: true,
        fabric: "Illustrated soft woven cotton",
        accessory: "petal-scarf",
    }),
    make("dusk-blue", "Dusk Blue", "sets", 10800, "#536e88", "#d9cbb1", "#dce5eb", "botanical", {
        image: "https://images.unsplash.com/photo-1693987642928-567ab35319d7?q=80&w=1000&auto=format&fit=crop",
        colorName: "Dusty blue",
        subtitle: "Softness is a state of mind.",
        bestSeller: true,
        fabric: "Illustrated soft woven cotton",
        description: "A graceful blue ensemble inspired by quiet evenings. Designed with an easy silhouette, delicate botanical details and a beautifully flowing finish.",
        stock: stock([5, 8, 6, 4, 2]),
        accessory: "sandstone-scarf",
    }),

    make("evening-muse", "Evening Muse", "dresses", 14500, "#51404f", "#d8ba87", "#e7dde5", "sprig", {
        image: "https://images.unsplash.com/photo-1669199583173-f6ff8afc52fd?q=80&w=735&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D",
        colorName: "Mulberry",
        subtitle: "Stay a little longer.",
        newArrival: true,
        fabric: "Premium embroidered silk blend",
        description: "An evening statement with a romantic silhouette, delicate detailing and a fluid drape. Created for intimate celebrations and memorable occasions.",
        stock: stock([3, 6, 5, 3, 1]),
        accessory: "petal-scarf",
    }),

    make("saffron-morning", "Saffron Morning", "sets", 9200, "#ba8740", "#f5ddb3", "#eee4ce", "flower", {
        image: "https://images.unsplash.com/photo-1669199208356-fdc383f4c880?q=80&w=735&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D",
        colorName: "Golden saffron",
        subtitle: "Bring your own sunshine.",
        newArrival: true,
        fabric: "Lightweight woven cotton",
        description: "A sun-inspired everyday ensemble with a relaxed fit, soft texture and timeless ethnic appeal. Made for effortless mornings and unhurried afternoons.",
        stock: stock([4, 7, 6, 3, 2]),
        accessory: "sandstone-scarf",
    }),

    make("cloud-linen", "Cloud Linen", "sets", 8800, "#dfd4bd", "#948169", "#ebe8e0", "sprig", {
        image: "https://images.unsplash.com/photo-1693987261489-41545984cea5?q=80&w=735&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D",
        colorName: "Natural linen",
        subtitle: "Nothing extra. Everything you need.",
        fabric: "Premium linen blend",
        description: "Understated elegance in its purest form. A relaxed, breathable ensemble with subtle detailing and a natural finish that never feels overdone.",
        stock: stock([5, 8, 6, 4, 2]),
        accessory: "sandstone-scarf",
    }),

    make("lilac-hours", "Lilac Hours", "dresses", 11800, "#9a88af", "#ead9ca", "#e9e3ee", "botanical", {
        image: "https://images.unsplash.com/photo-1669199815287-e21768199a88?q=80&w=735&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D",
        colorName: "Lavender mist",
        subtitle: "For the beautifully unplanned.",
        newArrival: true,
        fabric: "Soft flowing embroidered fabric",
        description: "A dreamy lavender creation featuring a graceful drape and delicate occasion-wear detailing. Made for celebrations that call for something special.",
        stock: stock([3, 6, 5, 3, 1]),
        accessory: "petal-scarf",
    }),

    make("fern-tunic", "Fern", "sets", 8400, "#49675c", "#cfca9e", "#dce5df", "flower", {
        image: "https://images.unsplash.com/photo-1669199815287-e21768199a88?q=80&w=735&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D",
        colorName: "Deep fern",
        subtitle: "A little closer to nature.",
        fabric: "Breathable cotton blend",
        description: "Inspired by lush botanical gardens, this relaxed tunic set brings together natural tones, understated detailing and everyday comfort.",
        stock: stock([5, 8, 6, 4, 2]),
        accessory: "sandstone-scarf",
    }),

    make("sandstone-scarf", "Sandstone", "scarves", 2800, "#c6a58a", "#f0ded0", "#ece1d5", "sprig", {
        image: "https://images.unsplash.com/photo-1669199208146-cf9144afde51?q=80&w=735&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D",
        colorName: "Warm sand",
        subtitle: "The layer that goes with everything.",
        fabric: "Lightweight modal",
        description: "A versatile finishing layer in a warm sandstone palette. Designed to complement earthy neutrals, botanical prints and everyday ethnic ensembles.",
        stock: { "One size": 12 },
    }),

    make("petal-scarf", "Petal", "scarves", 2800, "#ba8c9a", "#f0d6de", "#eee0e5", "flower", {
        image: "https://images.unsplash.com/photo-1669199205165-fc95b5be4563?q=80&w=735&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D",
        colorName: "Petal pink",
        subtitle: "A soft finishing note.",
        fabric: "Lightweight modal",
        newArrival: true,
        description: "A soft pink accessory designed to bring a delicate finishing touch to your wardrobe. Pair it with understated neutrals or romantic occasion wear.",
        stock: { "One size": 10 },
    }),

    make("midnight-wrap", "Midnight Wrap", "scarves", 5800, "#353946", "#b7a184", "#dedfe6", "botanical", {
        image: "https://images.unsplash.com/photo-1693987642928-567ab35319d7?q=80&w=1000&auto=format&fit=crop",
        colorName: "Midnight ink",
        subtitle: "Some things are worth waiting for.",
        fabric: "Premium embroidered modal",
        description: "A sophisticated statement wrap in deep midnight tones. An elegant finishing layer designed for evening styling and elevated everyday looks.",
        stock: { "One size": 0 },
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

