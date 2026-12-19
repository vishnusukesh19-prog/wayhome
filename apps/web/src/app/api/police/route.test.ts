import { afterEach, describe, expect, it, vi } from "vitest";
import { POST } from "./route";

describe("nearby police lookup", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("adds the Moodbidri station number when OSM uses the local spelling", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            elements: [
              {
                type: "node",
                id: 1,
                lat: 13.0667,
                lon: 75.0001,
                tags: { name: "Moodabidre Police Station" },
              },
            ],
          }),
          { status: 200 },
        ),
      ),
    );

    const response = await POST(
      new Request("http://localhost/api/police", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lat: 13.0667, lon: 75.0001 }),
      }),
    );
    const body = (await response.json()) as {
      stations: { name: string; phone: string | null }[];
    };

    expect(response.status).toBe(200);
    expect(body.stations[0].phone).toBe("08258 236333");
  });
});
