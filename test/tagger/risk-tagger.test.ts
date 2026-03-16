import { describe, it, expect } from "vitest";
import { tagRisk } from "../../src/tagger/risk-tagger.js";

describe("tagRisk", () => {
  it("marks Bash as side_effect=true, external_write", () => {
    const tags = tagRisk("Bash");
    expect(tags.side_effect).toBe(true);
    expect(tags.tool_kind).toBe("external_write");
  });

  it("marks Read as side_effect=false, read_only", () => {
    const tags = tagRisk("Read");
    expect(tags.side_effect).toBe(false);
    expect(tags.tool_kind).toBe("read_only");
  });

  it("marks Glob as side_effect=false, read_only", () => {
    const tags = tagRisk("Glob");
    expect(tags.side_effect).toBe(false);
    expect(tags.tool_kind).toBe("read_only");
  });

  it("marks Write as side_effect=true, requires_confirmation=true", () => {
    const tags = tagRisk("Write");
    expect(tags.side_effect).toBe(true);
    expect(tags.requires_confirmation).toBe(true);
  });

  it("marks Edit as side_effect=true", () => {
    const tags = tagRisk("Edit");
    expect(tags.side_effect).toBe(true);
  });

  it("marks WebFetch as external_read, no side_effect", () => {
    const tags = tagRisk("WebFetch");
    expect(tags.side_effect).toBe(false);
    expect(tags.tool_kind).toBe("external_read");
  });

  it("returns sensible defaults for unknown tools", () => {
    const tags = tagRisk("UnknownTool");
    expect(tags.side_effect).toBe(false);
    expect(tags.tool_kind).toBe("read_only");
    expect(tags.requires_confirmation).toBe(false);
  });
});
