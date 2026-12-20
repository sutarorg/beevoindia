"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

export function LegalToc({ sections }: { sections: Array<{ id: string; title: string }> }) {
  const [active, setActive] = useState(sections[0]?.id ?? "");

  useEffect(() => {
    const elements = sections
      .map((section) => document.getElementById(section.id))
      .filter((element): element is HTMLElement => Boolean(element));
    if (elements.length === 0) return;
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]?.target.id) setActive(visible[0].target.id);
      },
      { rootMargin: "-18% 0px -65% 0px", threshold: [0, 1] },
    );
    elements.forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, [sections]);

  return (
    <nav className="legal-toc" aria-label="On this page">
      <p>On this page</p>
      <ol>
        {sections.map((section, index) => (
          <li key={section.id}>
            <a
              href={`#${section.id}`}
              className={cn(active === section.id && "legal-toc-active")}
              aria-current={active === section.id ? "location" : undefined}
              onClick={() => setActive(section.id)}
            >
              <span>{String(index + 1).padStart(2, "0")}</span>{section.title}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}
