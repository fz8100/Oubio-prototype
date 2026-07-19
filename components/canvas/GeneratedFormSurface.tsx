"use client";

import React, { useState } from "react";
import { Card } from "@/components/ui/Card";
import { Typography } from "@/components/ui/Typography";
import { Button } from "@/components/ui/Button";
import type { CanvasBlock } from "@/lib/canvas/blocks";

interface Props {
  block: Extract<CanvasBlock, { type: "form" }>;
  onSubmit?: (values: Record<string, string | number>) => void;
  loading?: boolean;
}

export function GeneratedFormSurface({ block, onSubmit, loading }: Props) {
  const [values, setValues] = useState<Record<string, string>>(() => {
    const initial: Record<string, string> = {};
    for (const f of block.fields) {
      initial[f.name] = String(f.value ?? "");
    }
    return initial;
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit?.(values);
  };

  return (
    <Card padding="md">
      <Typography variant="card-title" className="mb-1">
        {block.title}
      </Typography>
      {block.description && (
        <Typography variant="body-small" className="mb-4">
          {block.description}
        </Typography>
      )}

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        {block.fields.map((field) => (
          <div key={field.name} className="flex flex-col gap-1">
            <label className="text-[13px] font-medium text-text-primary">
              {field.label}
              {field.required && <span className="ml-0.5 text-semantic-red">*</span>}
            </label>
            {field.fieldType === "textarea" ? (
              <textarea
                value={values[field.name] ?? ""}
                onChange={(e) =>
                  setValues((v) => ({ ...v, [field.name]: e.target.value }))
                }
                className="focus:ring-accent/50 rounded-md border border-border bg-surface px-3 py-2 text-[14px] text-text-primary focus:outline-none focus:ring-2"
                rows={3}
              />
            ) : field.fieldType === "select" ? (
              <select
                value={values[field.name] ?? ""}
                onChange={(e) =>
                  setValues((v) => ({ ...v, [field.name]: e.target.value }))
                }
                className="focus:ring-accent/50 rounded-md border border-border bg-surface px-3 py-2 text-[14px] text-text-primary focus:outline-none focus:ring-2"
              >
                {field.options?.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            ) : (
              <input
                type={
                  field.fieldType === "currency" || field.fieldType === "text"
                    ? "text"
                    : field.fieldType
                }
                value={values[field.name] ?? ""}
                onChange={(e) =>
                  setValues((v) => ({ ...v, [field.name]: e.target.value }))
                }
                className="focus:ring-accent/50 rounded-md border border-border bg-surface px-3 py-2 text-[14px] text-text-primary placeholder:text-text-tertiary focus:outline-none focus:ring-2"
              />
            )}
            {field.helpText && (
              <span className="text-[12px] text-text-tertiary">{field.helpText}</span>
            )}
          </div>
        ))}

        <div className="flex items-center gap-3 pt-2">
          <Button variant="primary" size="md" loading={loading} type="submit">
            {block.submitLabel}
          </Button>
          {block.secondaryLabel && (
            <Button variant="secondary" size="md" type="button">
              {block.secondaryLabel}
            </Button>
          )}
        </div>
      </form>
    </Card>
  );
}
