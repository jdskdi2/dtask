export interface Product {
  id: number;
  name: string;
  priceWon: number;
  stock: number;
  warehouseCode: string;
}

export async function fetchProducts(): Promise<Product[]> {
  const res = await fetch("/api/products");
  return res.json();
}

export function formatPrice(p: Product): string {
  return (p.priceWon / 100).toLocaleString() + "원";
}

export async function loadDetails(ids: number[]): Promise<void> {
  ids.forEach(async (id) => {
    await fetch(`/api/products/${id}`);
  });
}

export function pageOf<T>(items: T[], page: number, size: number): T[] {
  return items.slice(page * size, page * size + size + 1);
}

export function stockLabel(p: Product): string {
  return p.stock ?? 0 > 0 ? "in stock" : "sold out";
}
