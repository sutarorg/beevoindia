"use client";

import { useDeferredValue, useMemo, useState } from "react";
import { Search, X } from "lucide-react";
import type { StoreProduct } from "@/lib/store/contracts";
import { ProductCard } from "./product-card";

type Sort = "featured" | "price-asc" | "price-desc" | "name";

export function ProductExplorer({ products, storeSlug, serverBacked }: { products: StoreProduct[]; storeSlug: string; serverBacked: boolean }) {
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<Sort>("featured");
  const deferredQuery = useDeferredValue(query);
  const visible = useMemo(() => {
    const needle = deferredQuery.trim().toLowerCase();
    const filtered = needle
      ? products.filter((product) => `${product.name} ${product.description} ${product.options.map((option) => option.values.join(" ")).join(" ")}`.toLowerCase().includes(needle))
      : [...products];
    return filtered.sort((a, b) => {
      if (sort === "price-asc") return a.priceMinor - b.priceMinor;
      if (sort === "price-desc") return b.priceMinor - a.priceMinor;
      if (sort === "name") return a.name.localeCompare(b.name);
      return products.indexOf(a) - products.indexOf(b);
    });
  }, [products, deferredQuery, sort]);

  return (
    <div className="store-explorer">
      <div className="store-explorer-controls">
        <label className="store-search-field">
          <span>Search this collection</span>
          <span className="store-input-with-icon"><Search size={18} aria-hidden="true" /><input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Try a product or option" /></span>
        </label>
        <label className="store-sort-field">
          <span>Sort products</span>
          <select value={sort} onChange={(event) => setSort(event.target.value as Sort)}>
            <option value="featured">Featured</option>
            <option value="price-asc">Price: low to high</option>
            <option value="price-desc">Price: high to low</option>
            <option value="name">Name: A–Z</option>
          </select>
        </label>
      </div>
      <p className="store-results-count" aria-live="polite">Showing {visible.length} of {products.length} products</p>
      {visible.length > 0 ? (
        <div className="store-product-grid">
          {visible.map((product) => <ProductCard key={product.id} product={product} storeSlug={storeSlug} serverBacked={serverBacked} />)}
        </div>
      ) : (
        <div className="store-empty-state">
          <h2>No matching products</h2>
          <p>Try a different search or clear it to see this collection.</p>
          <button type="button" className="store-button store-button-secondary" onClick={() => setQuery("")}><X size={16} aria-hidden="true" />Clear search</button>
        </div>
      )}
    </div>
  );
}
