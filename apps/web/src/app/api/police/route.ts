type OverpassElement = {
  type: string;
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
};

const SEARCH_RADIUS_METERS = 15000;
const OVERPASS_ENDPOINTS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.private.coffee/api/interpreter",
];
const DIRECTORY_SOURCE =
  "https://ahtudk.blogspot.com/p/mangaluru-city-police.html";
const POLICE_CONTACTS = [
  {
    aliases: ["moodabidri", "moodabidre", "moodbidri", "mudbidri"],
    phone: "08258 236333",
  },
  { aliases: ["mulki"], phone: "0824 2290560" },
  { aliases: ["bajpe"], phone: "0824 2220531" },
  { aliases: ["surathkal"], phone: "0824 2220540" },
  { aliases: ["panambur"], phone: "0824 2220528" },
  { aliases: ["kavoor"], phone: "0824 2220533" },
];
const MOODBIDRI_STATION = {
  id: "directory-moodabidri",
  name: "Moodabidri Police Station",
  address:
    "Opp. Rotary English Medium School, Mulki–Belthangady Highway, Moodbidri, Karnataka 574227",
  phone: "08258 236333",
  phoneSource: DIRECTORY_SOURCE,
  lat: 13.0667,
  lon: 75.0001,
};

function stationPoint(element: OverpassElement) {
  if (typeof element.lat === "number" && typeof element.lon === "number")
    return { lat: element.lat, lon: element.lon };
  return element.center ?? null;
}

function stationAddress(tags: Record<string, string>) {
  const street = [tags["addr:housenumber"], tags["addr:street"]]
    .filter(Boolean)
    .join(" ");
  return [
    street,
    tags["addr:suburb"],
    tags["addr:city"] || tags["addr:town"],
    tags["addr:postcode"],
  ]
    .filter(Boolean)
    .join(", ");
}

function distanceInMeters(
  from: { lat: number; lon: number },
  to: { lat: number; lon: number },
) {
  const radians = (degrees: number) => (degrees * Math.PI) / 180;
  const latDelta = radians(to.lat - from.lat);
  const lonDelta = radians(to.lon - from.lon);
  const a =
    Math.sin(latDelta / 2) ** 2 +
    Math.cos(radians(from.lat)) *
      Math.cos(radians(to.lat)) *
      Math.sin(lonDelta / 2) ** 2;
  return 6371000 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function directoryPhone(name: string) {
  const normalizedName = name.toLowerCase();
  return POLICE_CONTACTS.find((contact) =>
    contact.aliases.some((alias) => normalizedName.includes(alias)),
  );
}

async function fetchPoliceElements(query: string) {
  const failures: string[] = [];
  for (const endpoint of OVERPASS_ENDPOINTS) {
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8",
          "User-Agent": "WayhomeWebsite/1.0 (nearby police station lookup)",
        },
        body: new URLSearchParams({ data: query }),
        signal: AbortSignal.timeout(15000),
        cache: "no-store",
      });
      if (!response.ok) {
        failures.push(`${new URL(endpoint).hostname}: HTTP ${response.status}`);
        continue;
      }
      const result = (await response.json()) as { elements?: unknown };
      if (!Array.isArray(result.elements))
        throw new Error("The station service returned an invalid response.");
      return result.elements as OverpassElement[];
    } catch (cause) {
      failures.push(
        cause instanceof Error ? cause.message : "Network request failed",
      );
    }
  }
  throw new Error(failures.join("; "));
}

export async function POST(request: Request) {
  let coordinates: { lat?: unknown; lon?: unknown };
  try {
    coordinates = (await request.json()) as { lat?: unknown; lon?: unknown };
  } catch {
    return Response.json(
      { error: "A valid location is required." },
      { status: 400 },
    );
  }

  const { lat, lon } = coordinates;
  if (
    typeof lat !== "number" ||
    typeof lon !== "number" ||
    !Number.isFinite(lat) ||
    !Number.isFinite(lon) ||
    lat < -90 ||
    lat > 90 ||
    lon < -180 ||
    lon > 180
  ) {
    return Response.json(
      { error: "A valid location is required." },
      { status: 400 },
    );
  }

  const query = `[out:json][timeout:20];(node["amenity"="police"](around:${SEARCH_RADIUS_METERS},${lat},${lon});way["amenity"="police"](around:${SEARCH_RADIUS_METERS},${lat},${lon});relation["amenity"="police"](around:${SEARCH_RADIUS_METERS},${lat},${lon}););out center tags;`;

  try {
    const elements = await fetchPoliceElements(query);
    const stations = elements.flatMap((element) => {
      const point = stationPoint(element);
      if (!point) return [];
      const tags = element.tags ?? {};
      const name = tags.name || tags["name:en"] || "Police station";
      const phone =
        tags.phone ||
        tags["contact:phone"] ||
        directoryPhone(name)?.phone ||
        null;
      return [
        {
          id: `${element.type}-${element.id}`,
          name,
          address: stationAddress(tags),
          phone,
          phoneSource:
            tags.phone || tags["contact:phone"]
              ? "https://www.openstreetmap.org/copyright"
              : phone
                ? DIRECTORY_SOURCE
                : null,
          ...point,
        },
      ];
    });
    const knownDistance = distanceInMeters({ lat, lon }, MOODBIDRI_STATION);
    if (knownDistance <= SEARCH_RADIUS_METERS) {
      const matchingStation = stations.find(
        (station) =>
          station.id.toLowerCase().includes("moodabidri") ||
          distanceInMeters(station, MOODBIDRI_STATION) <= 250,
      );
      if (matchingStation) {
        if (!matchingStation.phone) {
          matchingStation.phone = MOODBIDRI_STATION.phone;
          matchingStation.phoneSource = DIRECTORY_SOURCE;
        }
      } else {
        stations.push(MOODBIDRI_STATION);
      }
    }
    return Response.json({ stations });
  } catch (cause) {
    if (
      distanceInMeters({ lat, lon }, MOODBIDRI_STATION) <= SEARCH_RADIUS_METERS
    ) {
      return Response.json({
        stations: [MOODBIDRI_STATION],
        notice:
          "Live map search is temporarily unavailable. Showing the Moodabidri police contact from the police directory.",
      });
    }
    return Response.json(
      {
        error:
          "Nearby station search is temporarily unavailable. Please try again, or call 112 for immediate help.",
      },
      { status: 503 },
    );
  }
}
