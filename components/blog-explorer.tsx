"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, Search, X } from "lucide-react";
import { useMemo, useState } from "react";

export type BlogCardData = {
  slug: string;
  title: string;
  description: string;
  category: string;
  image: string;
  imageAlt: string;
  imageWidth: number;
  imageHeight: number;
  readingTime: number;
};

export function BlogExplorer({ articles }: { articles: BlogCardData[] }) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All guides");
  const categories = ["All guides", ...Array.from(new Set(articles.map((article) => article.category))).sort()];

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return articles.filter((article) => {
      const matchesCategory = category === "All guides" || article.category === category;
      const matchesQuery = !needle || `${article.title} ${article.description} ${article.category}`.toLowerCase().includes(needle);
      return matchesCategory && matchesQuery;
    });
  }, [articles, category, query]);

  function clearFilters() {
    setQuery("");
    setCategory("All guides");
  }

  return (
    <div className="blog-explorer">
      <div className="blog-filter-bar">
        <div className="blog-search-field">
          <label htmlFor="blog-search">Search seller guides</label>
          <div className="input-with-icon">
            <Search size={18} aria-hidden="true" />
            <input
              id="blog-search"
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Try “stock” or “photography”"
            />
            {query ? (
              <button type="button" className="input-clear" onClick={() => setQuery("")} aria-label="Clear search">
                <X size={16} aria-hidden="true" />
              </button>
            ) : null}
          </div>
        </div>
        <div className="blog-category-field">
          <label htmlFor="blog-category">Category</label>
          <select id="blog-category" value={category} onChange={(event) => setCategory(event.target.value)}>
            {categories.map((item) => <option key={item}>{item}</option>)}
          </select>
        </div>
      </div>
      <div className="blog-results-meta" aria-live="polite">
        <p>{filtered.length} {filtered.length === 1 ? "guide" : "guides"}</p>
        {(query || category !== "All guides") ? <button type="button" className="text-button" onClick={clearFilters}>Clear filters</button> : null}
      </div>
      {filtered.length > 0 ? (
        <div className="blog-card-grid">
          {filtered.map((article) => (
            <article className="blog-card" key={article.slug}>
              <Link href={`/blog/${article.slug}`} className="blog-card-image" tabIndex={-1} aria-hidden="true">
                <Image src={article.image} alt="" width={article.imageWidth} height={article.imageHeight} sizes="(max-width: 700px) 100vw, (max-width: 1199px) 50vw, 30vw" />
                <span className="blog-card-category">{article.category}</span>
              </Link>
              <div className="blog-card-body">
                <div className="blog-card-meta"><span>{article.category}</span><span>{article.readingTime} min read</span></div>
                <h2><Link href={`/blog/${article.slug}`}>{article.title}</Link></h2>
                <p>{article.description}</p>
                <Link href={`/blog/${article.slug}`} className="text-link">Read the guide <ArrowUpRight size={15} aria-hidden="true" /></Link>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="empty-state">
          <Search size={28} aria-hidden="true" />
          <h2>No guides match that search</h2>
          <p>Try a broader word or clear the category filter. The seller guides are still available.</p>
          <button type="button" className="button button-secondary" onClick={clearFilters}>Show all guides</button>
        </div>
      )}
    </div>
  );
}
