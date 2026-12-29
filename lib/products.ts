export const products = [
  {
    id: "cardamom",
    name: "Green Cardamom",
    price: 149,
    size: 25,
    color: "#e3ebd8",
    description: "Floral, fragrant pods for chai, kheer and pulao.",
  },
  {
    id: "star-anise",
    name: "Star Anise",
    price: 119,
    size: 50,
    color: "#f6dfcc",
    description: "Sweet, warming stars for biryani and slow cooking.",
  },
  {
    id: "black-pepper",
    name: "Black Pepper",
    price: 99,
    size: 50,
    color: "#e6e2de",
    description: "Bold whole peppercorns with a lingering heat.",
  },
  {
    id: "cumin",
    name: "Cumin Seeds",
    price: 59,
    size: 50,
    color: "#f5e9c9",
    description: "Earthy, nutty seeds for tadka and jeera rice.",
  },
  {
    id: "cloves",
    name: "Cloves",
    price: 89,
    size: 25,
    color: "#f3dfd9",
    description: "Intensely aromatic buds for masala chai and curries.",
  },
  {
    id: "fennel",
    name: "Fennel Seeds",
    price: 49,
    size: 50,
    color: "#e6ebd3",
    description: "Sweet, cooling seeds for pickles and after meals.",
  },
];
export type Product = (typeof products)[number];
export type Cart = {
  id: string;
  items: Product[];
  payment: string;
  order: string;
};
export const total = (c: Cart) => c.items.reduce((s, p) => s + p.price, 0);
export const summary = (c: Cart) =>
  c.items.map((p) => p.name + " " + p.size + "g").join(", ");
