import type { MetadataRoute } from "next";
import { articles } from "@/lib/blog";
import { legalDocuments } from "@/lib/legal";
import { SITE } from "@/lib/site";
import { useCases } from "@/lib/use-cases";

export default function sitemap(): MetadataRoute.Sitemap {
  const staticRoutes = [
    { path: "/", priority: 1, changeFrequency: "weekly" as const },
    { path: "/about", priority: 0.6, changeFrequency: "monthly" as const },
    { path: "/features", priority: 0.9, changeFrequency: "weekly" as const },
    { path: "/how-it-works", priority: 0.9, changeFrequency: "monthly" as const },
    { path: "/pricing", priority: 0.9, changeFrequency: "weekly" as const },
    { path: "/use-cases", priority: 0.8, changeFrequency: "monthly" as const },
    { path: "/blog", priority: 0.8, changeFrequency: "weekly" as const },
    { path: "/faq", priority: 0.7, changeFrequency: "monthly" as const },
    { path: "/contact", priority: 0.6, changeFrequency: "monthly" as const },
    ...legalDocuments.map((document) => ({
      path: `/${document.slug}`,
      priority: 0.5,
      changeFrequency: "yearly" as const,
    })),
  ];

  return [
    ...staticRoutes.map((route) => ({
      url: route.path === "/" ? SITE.url : `${SITE.url}${route.path}`,
      changeFrequency: route.changeFrequency,
      priority: route.priority,
    })),
    ...useCases.map((useCase) => ({
      url: `${SITE.url}/use-cases/${useCase.slug}`,
      changeFrequency: "monthly" as const,
      priority: 0.7,
    })),
    ...articles.map((article) => ({
      url: `${SITE.url}/blog/${article.slug}`,
      changeFrequency: "monthly" as const,
      priority: 0.6,
    })),
  ];
}
