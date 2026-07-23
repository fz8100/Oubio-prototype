import { describe, it, expect } from "vitest";
import { canvasBlockSchema, CANVAS_BLOCK_TYPES } from "@/lib/canvas/blocks";
import { getCanvasBlockType, canvasDocumentSchema } from "@/lib/canvas/schema";
import { SessionDataSource } from "@/lib/data-source/session-source";
import { buildSessionState } from "@/lib/session/seed";
import { getAppNow } from "@/lib/dates";
import { buildVerifiedDocument } from "@/lib/agent/render";
import type { RenderSpec } from "@/lib/agent/render";

function createDs(): SessionDataSource {
  return new SessionDataSource(buildSessionState(getAppNow()));
}

describe("text block schema", () => {
  it("accepts a minimal valid text block", () => {
    const result = canvasBlockSchema.safeParse({
      type: "text",
      id: "t-1",
      body: "This is a narrative note.",
    });
    expect(result.success).toBe(true);
  });

  it("accepts a text block with title and tone", () => {
    const result = canvasBlockSchema.safeParse({
      type: "text",
      id: "t-2",
      title: "Analysis",
      body: "Harbor Health Systems has the largest overdue invoice.",
      tone: "warning",
    });
    expect(result.success).toBe(true);
  });

  it("rejects a text block with empty body", () => {
    const result = canvasBlockSchema.safeParse({
      type: "text",
      id: "t-3",
      body: "",
    });
    expect(result.success).toBe(false);
  });

  it("rejects a text block with invalid tone", () => {
    const result = canvasBlockSchema.safeParse({
      type: "text",
      id: "t-4",
      body: "Some text",
      tone: "invalid",
    });
    expect(result.success).toBe(false);
  });

  it("accepts all valid tone values", () => {
    for (const tone of ["neutral", "positive", "warning", "danger"]) {
      const result = canvasBlockSchema.safeParse({
        type: "text",
        id: `t-${tone}`,
        body: `Tone: ${tone}`,
        tone,
      });
      expect(result.success).toBe(true);
    }
  });
});

describe("getCanvasBlockType for text", () => {
  it("returns 'text' for a text block", () => {
    const block = {
      type: "text" as const,
      id: "t-1",
      body: "Hello world",
    };
    expect(getCanvasBlockType(block)).toBe("text");
  });
});

describe("CANVAS_BLOCK_TYPES includes text", () => {
  it("includes 'text' in the block types array", () => {
    expect(CANVAS_BLOCK_TYPES).toContain("text");
  });
});

describe("canvas document with text block", () => {
  it("passes canvasDocumentSchema with a text block", () => {
    const doc = {
      id: "doc-1",
      requestLabel: "test request",
      title: "Test Document",
      status: "READY" as const,
      blocks: [
        {
          type: "text" as const,
          id: "t-1",
          body: "This is an analysis note.",
          tone: "neutral" as const,
        },
      ],
      generatedAt: new Date().toISOString(),
    };
    const result = canvasDocumentSchema.safeParse(doc);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.blocks).toHaveLength(1);
      expect(result.data.blocks[0]!.type).toBe("text");
    }
  });

  it("passes canvasDocumentSchema with mixed content including text", () => {
    const doc = {
      id: "doc-2",
      requestLabel: "mixed test",
      title: "Mixed Document",
      status: "READY" as const,
      blocks: [
        {
          type: "text" as const,
          id: "t-1",
          body: "Here is a summary of the results.",
          tone: "neutral" as const,
        },
        {
          type: "metric_grid" as const,
          id: "m-1",
          columns: 2 as const,
          metrics: [
            { label: "Total", value: "10", icon: "invoice" as const },
          ],
        },
      ],
      generatedAt: new Date().toISOString(),
    };
    const result = canvasDocumentSchema.safeParse(doc);
    expect(result.success).toBe(true);
  });

  it("buildVerifiedDocument produces a text block from note kind", async () => {
    const ds = createDs();
    const spec: RenderSpec = {
      title: "Notes Test",
      blocks: [
        {
          kind: "note",
          text: "This is an LLM-generated narrative about the data.",
        },
      ],
    };
    const doc = await buildVerifiedDocument(ds, "test", spec);
    expect(doc.status).toBe("READY");
    expect(doc.blocks).toHaveLength(1);
    const block = doc.blocks[0]!;
    expect(block.type).toBe("text");
    if (block.type !== "text") throw new Error("unreachable");
    expect(block.body).toBe("This is an LLM-generated narrative about the data.");
  });

  it("buildVerifiedDocument produces a text block from narrative field", async () => {
    const ds = createDs();
    const spec: RenderSpec = {
      title: "Narrative Test",
      narrative: "Executive summary of the financial analysis.",
      blocks: [
        {
          kind: "metrics",
          items: [
            { label: "Count", source: { agg: "count" } },
          ],
        },
      ],
    };
    const doc = await buildVerifiedDocument(ds, "test", spec);
    expect(doc.status).toBe("READY");
    expect(doc.blocks).toHaveLength(2);
    const textBlock = doc.blocks[0]!;
    expect(textBlock.type).toBe("text");
    if (textBlock.type !== "text") throw new Error("unreachable");
    expect(textBlock.body).toBe("Executive summary of the financial analysis.");
    expect(doc.blocks[1]!.type).toBe("metric_grid");
  });
});
