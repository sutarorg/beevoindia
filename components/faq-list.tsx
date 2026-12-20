"use client";

import Link from "next/link";
import { ArrowRight, Minus, Plus } from "lucide-react";
import { useState } from "react";
import type { FaqGroup } from "@/lib/content";
import { cn } from "@/lib/utils";

export function FaqList({ groups, expandAll = false }: { groups: FaqGroup[]; expandAll?: boolean }) {
  const [openItems, setOpenItems] = useState<Set<string>>(
    () => new Set(expandAll ? [] : groups.flatMap((group) => group.items.slice(0, 1).map((item) => item.id))),
  );
  const allOpen = groups.every((group) => group.items.every((item) => openItems.has(item.id)));

  function toggle(id: string) {
    setOpenItems((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleAll() {
    setOpenItems(allOpen ? new Set() : new Set(groups.flatMap((group) => group.items.map((item) => item.id))));
  }

  return (
    <div className="faq-list">
      {expandAll ? (
        <div className="faq-list-toolbar">
          <p>Choose a question to reveal its answer.</p>
          <button type="button" className="text-button" onClick={toggleAll}>
            {allOpen ? "Collapse all" : "Expand all"}
          </button>
        </div>
      ) : null}
      {groups.map((group) => (
        <section className="faq-group" key={group.id} aria-labelledby={`faq-group-${group.id}`}>
          <h2 id={`faq-group-${group.id}`}>{group.title}</h2>
          <div className="faq-items">
            {group.items.map((item) => {
              const isOpen = openItems.has(item.id);
              const panelId = `panel-${item.id}`;
              const buttonId = `button-${item.id}`;
              return (
                <div className={cn("faq-item", isOpen && "faq-item-open")} key={item.id}>
                  <h3>
                    <button
                      id={buttonId}
                      type="button"
                      className="faq-question"
                      aria-expanded={isOpen}
                      aria-controls={panelId}
                      onClick={() => toggle(item.id)}
                    >
                      <span>{item.question}</span>
                      {isOpen ? <Minus size={19} aria-hidden="true" /> : <Plus size={19} aria-hidden="true" />}
                    </button>
                  </h3>
                  <div id={panelId} role="region" aria-labelledby={buttonId} hidden={!isOpen} className="faq-answer">
                    <p>{item.answer}</p>
                    {item.link ? (
                      <Link href={item.link.href} className="text-link">
                        {item.link.label} <ArrowRight size={15} aria-hidden="true" />
                      </Link>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
