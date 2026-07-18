"use client";

import React from "react";
import * as TabsPrimitive from "@radix-ui/react-tabs";
import { Typography } from "./Typography";

interface Tab {
  id: string;
  label: string;
  content: React.ReactNode;
  badge?: number;
}

interface TabsProps {
  tabs: Tab[];
  activeTab: string;
  onChange: (tabId: string) => void;
  label: string;
}

export function Tabs({ tabs, activeTab, onChange, label }: TabsProps) {
  return (
    <TabsPrimitive.Root value={activeTab} onValueChange={onChange}>
      <TabsPrimitive.List
        className="flex gap-1 border-b border-border"
        aria-label={label}
      >
        {tabs.map((tab) => (
          <TabsPrimitive.Trigger
            key={tab.id}
            value={tab.id}
            className="focus-visible:ring-accent/50 -mb-px flex min-h-11 items-center gap-1.5 border-b-2 border-transparent px-3 text-[14px] font-medium text-text-secondary transition-colors duration-150 hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 data-[state=active]:border-accent data-[state=active]:text-accent"
          >
            <Typography variant="body" as="span">
              {tab.label}
            </Typography>
            {tab.badge !== undefined && (
              <Typography
                variant="caption"
                as="span"
                className="flex h-5 min-w-5 items-center justify-center rounded-full bg-surface-subtle px-1.5 text-text-secondary"
              >
                {tab.badge}
              </Typography>
            )}
          </TabsPrimitive.Trigger>
        ))}
      </TabsPrimitive.List>
      {tabs.map((tab) => (
        <TabsPrimitive.Content key={tab.id} value={tab.id}>
          {tab.content}
        </TabsPrimitive.Content>
      ))}
    </TabsPrimitive.Root>
  );
}
