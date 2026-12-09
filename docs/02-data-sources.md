# Data Sources

## Overview

Coastal Intelligence integrates open maritime and environmental data from multiple providers.

| Provider | Dataset | Data | Priority |
|---|---|---|---|
| Kystverket | Open AIS | Vessel positions, speed and course | MVP |
| Kystverket | Historical AIS | Historical vessel activity | Fallback |
| MET Norway | Locationforecast | Weather and wind forecasts | Next |
| MET Norway | Oceanforecast | Waves and ocean conditions | Next |
| Kartverket | Water levels | Tides and water levels | Future |
| BarentsWatch | Maritime APIs | Maritime and vessel data | Future |
| Copernicus Marine | Oceanographic datasets | Ocean conditions and historical data | Future |

## Initial Data Sources

### Kystverket — Open AIS

- Protocol: TCP
- Host: 153.44.253.27
- Port: 5631
- Format: NMEA/AIS
- Authentication: None
- License: NLOD
- Status: Connection testing pending

Used for vessel visualization, filtering, traffic statistics and rule-based anomaly detection.

[Documentation](https://www.kystverket.no/sjotransport-og-havn/ais/tilgang-pa-ais-data/)

### Kystverket — Historical AIS

- Format: Parquet
- Purpose: Historical analysis and fallback dataset
- Status: TCP connection and raw data reception verified.
- Validation date: 2026-12-09.
- AIS decoding: Pending.

[Documentation](https://hais.kystverket.no/about)

### MET Norway — Locationforecast

- Protocol: HTTPS
- Format: JSON
- Requirement: Identifiable User-Agent and compliant caching
- Status: Not tested

[Documentation](https://api.met.no/weatherapi/locationforecast/2.0/documentation)

### MET Norway — Oceanforecast

- Protocol: HTTPS
- Format: GeoJSON
- Requirement: Identifiable User-Agent and compliant caching
- Status: Not tested

[Documentation](https://api.met.no/weatherapi/oceanforecast/2.0/documentation)

## Data Quality Requirements

- Validate coordinates and timestamps.
- Normalize data formats and measurement units.
- Handle missing, invalid and duplicate records.
- Respect licensing, attribution and API usage policies.
- Display data sources and update timestamps.
- Distinguish forecasts, observations, live and historical data.
- Handle unavailable data sources gracefully.

## Limitations

External data may be incomplete, inaccurate or delayed. Geographic coverage and update frequency vary between providers. AIS does not represent all vessel activity.

The platform is not intended for navigation or safety-critical decisions.

## Integration Strategy

Start with AIS integration and geographic visualization. Use historical AIS data if live connectivity is unavailable.

Additional providers will be integrated incrementally through independent data adapters.
