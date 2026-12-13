## Data Pipeline

![AIS Data Pipeline](images/data-pipeline.png)

*Figure 1 — AIS data ingestion and processing pipeline.*

# Coastal Intelligence — Technical Specification

**Version:** 0.1  
**Status:** Proposed architecture

## 1. System Overview

Coastal Intelligence is a modular fullstack application that collects, processes, analyzes and visualizes maritime data from external sources.

The initial prototype focuses on AIS vessel data from Kystverket.

## 2. Technology Stack

| Component | Technology |
|---|---|
| Backend | Python, FastAPI |
| AIS decoding | pyais |
| Data validation | Pydantic |
| Frontend | Next.js, React, TypeScript |
| Styling | Tailwind CSS |
| Mapping | MapLibre GL JS |
| Charts | Recharts |
| Testing | Pytest |
| Version control | Git and GitHub |
| Database | PostgreSQL and PostGIS — future |

## 3. MVP Requirements

- Receive and decode real AIS data.
- Validate and normalize vessel information.
- Maintain the latest known vessel positions.
- Expose structured data through a REST API.
- Display vessels on an interactive map.
- Filter vessels by available attributes.
- Present basic maritime traffic statistics.
- Generate simple rule-based insights.
- Display data sources and update timestamps.
- Handle connection failures and missing data.

## 4. System Architecture

![System Architecture](images/system-architecture.png)

*Figure 2 — Proposed MVP system architecture.*

The application consists of three main components:

- **Data sources:** External maritime data providers.
- **Backend:** Data ingestion, decoding, validation, caching, analysis and API endpoints.
- **Frontend:** Interactive maps, vessel information, statistics and insights.

The initial prototype uses an in-memory vessel cache instead of a persistent database.

## 5. Data Pipeline

![AIS Data Pipeline](images/data-pipeline.svg)

*Figure 1 — AIS data ingestion and processing pipeline.*

AIS messages are received through a TCP connection, decoded using pyais, validated and converted into a consistent internal data model.

The backend maintains the latest known vessel state and exposes structured JSON through a REST API.

The frontend periodically retrieves updated data for visualization.

## 6. Proposed API Endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| GET | /health | Application health |
| GET | /api/v1/vessels | Available vessel positions |
| GET | /api/v1/vessels/{mmsi} | Individual vessel information |
| GET | /api/v1/statistics | Maritime activity statistics |
| GET | /api/v1/insights | Rule-based insights |
| GET | /api/v1/sources | Data source status |

## 7. Initial Data Model

| Field | Type | Description |
|---|---|---|
| mmsi | Integer | Vessel identifier |
| name | String | Vessel name, if available |
| latitude | Float | Geographic latitude |
| longitude | Float | Geographic longitude |
| speed | Float | Speed over ground in knots |
| course | Float | Course over ground in degrees |
| heading | Integer | Vessel heading |
| vessel_type | Integer | AIS vessel type |
| updated_at | Datetime | Latest position update in UTC |
| source | String | Data provider |

Unavailable values are represented as null.

## 8. Reliability and Quality

- Validate geographic coordinates.
- Handle missing and invalid AIS values.
- Combine vessel messages using MMSI.
- Reconnect automatically after connection failures.
- Identify stale vessel positions.
- Limit memory usage.
- Respect data licensing and attribution requirements.
- Use automated tests for core processing logic.
- Protect configuration values and future API credentials.

## 9. Technical Decisions

- Python and FastAPI are selected for rapid development and existing Python experience.
- pyais is used instead of implementing AIS decoding from scratch.
- A modular monolithic backend is preferred over microservices.
- In-memory storage is used for the initial prototype.
- REST and periodic polling are preferred over WebSockets initially.
- Historical AIS data will serve as a fallback if live connectivity is unavailable.

## 10. Future Extensions

- PostgreSQL and PostGIS.
- MET Norway and additional data providers.
- Historical data storage.
- Advanced geographic analysis.
- Automated monitoring and notifications.
- Authentication and user management.
- Docker and automated CI/CD.

The proposed architecture will be refined during implementation.

## References

- https://fastapi.tiangolo.com/
- https://pyais.readthedocs.io/
- https://docs.pydantic.dev/
- https://nextjs.org/docs
- https://maplibre.org/maplibre-gl-js/docs/
- [Data Sources](02-data-sources.md)

### Vessel Storage

When new vessel data is received, the system checks whether
the vessel is already registered. Existing vessels are updated,
while new vessels are added to the system.

The latest known vessel information is temporarily stored
in memory.

![Vessel Storage](images/vessel-storage.png)

### Multi-source Data Integration

Coastal Intelligence is designed to combine vessel,
weather and ocean data into a single interactive
maritime dashboard.

![Data Sources](images/coastal-intelligence-data-sources.png)

## Performance Optimization

### Identified Problems

- Vessel data was lost whenever the backend restarted.
- Initial loading depended on incoming live AIS messages.
- The frontend fetched all vessels regardless of the visible map area.
- Repeated map updates caused unnecessary processing.

### Implemented Improvements

| Improvement | Benefit |
|---|---|
| SQLite persistence | Retains last-known vessel data across restarts |
| Viewport filtering (BBOX) | Retrieves vessels relevant to the visible map area |
| GZip compression | Reduces API response size |
| GeoJSON update optimization | Avoids redundant map updates |
| Request debouncing | Reduces unnecessary API requests |
| Request cancellation | Prevents outdated and overlapping requests |
| Cached data indicators | Distinguishes cached positions from live data |

### Results

- Faster initial vessel loading.
- Improved map responsiveness.
- More efficient data transfer.
- Improved resilience across backend restarts.

Backend tests and the frontend production build passed.
Initial manual testing indicated improved loading performance.
Further benchmarking is required to quantify the improvements.
