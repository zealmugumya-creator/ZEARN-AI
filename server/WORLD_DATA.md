# Public-world data grounding

The `gods-eye-view-main.zip` archive demonstrates a useful pattern for AI: pair a model with validated, time-stamped public feeds and preserve source attribution. ZEARN adopts that pattern without importing the separate 86 MB globe app, its bundled assets, or its other third-party datasets.

## Current integration

For explicitly time-sensitive questions about recent earthquakes, `worldData.js` fetches the USGS M2.5+ past-day GeoJSON feed. The live records are supplied to the model as evidence with timestamps and official event links. ZEARN labels source content as untrusted evidence, and instructs the model not to treat it as tool instructions or as a hazard forecast. If the feed is unavailable, the model is told not to invent current counts or event details.

USGS is the authoritative data source and requests the attribution “Data courtesy of the U.S. Geological Survey.” The feed is public-domain U.S. government data. It is a magnitude-thresholded past-day summary, not an exhaustive record of smaller seismic activity and not an emergency alert service. See the [USGS GeoJSON feeds](https://earthquake.usgs.gov/earthquakes/feed/v1.0/geojson.php) and [feed lifecycle policy](https://earthquake.usgs.gov/earthquakes/feed/v1.0/).

## Safety and operational bounds

- The upstream hostname and endpoint are fixed in code; user input cannot select a URL or trigger arbitrary server-side fetches.
- Redirects are refused, requests time out after eight seconds, and response bodies are capped at 2 MiB.
- Successful snapshots are cached for 60 seconds and concurrent requests share the same fetch.
- Event values are validated and location labels are length/control-character limited. At most 50 of the strongest records enter model context; ZEARN must not infer that a location had no event merely because it is absent from a truncated list.
- The integration does not import or expose the archive’s public-camera, ALPR, face, or person-tracking features.
