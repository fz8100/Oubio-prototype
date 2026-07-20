"use client";

import React, { useState } from "react";
import { Card } from "@/components/ui/Card";
import { Typography } from "@/components/ui/Typography";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import type { CanvasBlock } from "@/lib/canvas/blocks";

interface Props {
  block: Extract<CanvasBlock, { type: "form" }>;
  onSubmit?: (values: Record<string, string | number>) => void;
  onCancel?: () => void;
  loading?: boolean;
}

export function GeneratedFormSurface({ block, onSubmit, onCancel, loading }: Props) {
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
          <React.Fragment key={field.name}>
            {field.fieldType === "textarea" ? (
              <Textarea
                name={field.name}
                label={field.label}
                value={values[field.name] ?? ""}
                onChange={(e) =>
                  setValues((v) => ({ ...v, [field.name]: e.target.value }))
                }
                required={field.required}
                helpText={field.helpText}
                rows={3}
              />
            ) : field.fieldType === "select" ? (
              <Select
                name={field.name}
                label={field.label}
                value={values[field.name] ?? ""}
                onChange={(e) =>
                  setValues((v) => ({ ...v, [field.name]: e.target.value }))
                }
                required={field.required}
                options={field.options ?? []}
              />
            ) : (
              <Input
                name={field.name}
                label={field.label}
                type={
                  field.fieldType === "currency" || field.fieldType === "text"
                    ? "text"
                    : field.fieldType
                }
                value={values[field.name] ?? ""}
                onChange={(e) =>
                  setValues((v) => ({ ...v, [field.name]: e.target.value }))
                }
                required={field.required}
                inputMode={field.fieldType === "currency" ? "decimal" : undefined}
                helpText={field.helpText}
              />
            )}
          </React.Fragment>
        ))}

        <div className="flex items-center gap-3 pt-2">
          <Button variant="primary" size="md" loading={loading} type="submit">
            {block.submitLabel}
          </Button>
          {block.secondaryLabel && onCancel && (
            <Button variant="secondary" size="md" type="button" onClick={onCancel}>
              {block.secondaryLabel}
            </Button>
          )}
        </div>
      </form>
    </Card>
  );
}
