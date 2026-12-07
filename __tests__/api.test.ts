import { describe, it, expect } from "vitest";
import { GET as getCourses } from "../app/api/courses/route";
import { GET as getMuxAssets, POST as createMuxUpload } from "../app/api/mux/route";

describe("Learning Management System API Routes", () => {
  it("GET /api/courses returns course catalog", async () => {
    const req = new Request("http://localhost:3000/api/courses");
    const res = await getCourses(req);
    expect(res.status).toBe(200);

    const data = await res.json();
    expect(data.success).toBe(true);
    expect(Array.isArray(data.courses)).toBe(true);
    expect(data.courses.length).toBeGreaterThan(0);
    expect(data.courses[0]).toHaveProperty("title");
  });

  it("GET /api/mux returns Mux stream status and assets", async () => {
    const res = await getMuxAssets();
    expect(res.status).toBe(200);

    const data = await res.json();
    expect(data.success).toBe(true);
    expect(Array.isArray(data.assets)).toBe(true);
  });

  it("POST /api/mux creates an upload session fallback when unconfigured", async () => {
    const req = new Request("http://localhost:3000/api/mux", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ corsOrigin: "http://localhost:3000" }),
    });
    const res = await createMuxUpload(req);
    expect(res.status).toBe(200);

    const data = await res.json();
    expect(data.success).toBe(true);
    expect(data).toHaveProperty("uploadId");
  });
});
