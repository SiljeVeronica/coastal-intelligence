
# Coastal Intelligence — Project Roadmap

## Project Status

**Version:** v0.1 — MVP  
**Status:** Live and under development  
**Live Demo:** https://coastal-intelligence-gamma.vercel.app/

## Phase 1 — Planning

- [x] Set up project and GitHub repository
- [x] Write project brief
- [x] Explore potential users and their needs
- [x] Research available data sources
- [x] Test AIS connection
- [x] Receive and decode AIS data
- [x] Create data flow diagram
- [x] Write technical documentation
- [x] Create project roadmap

## Phase 2 — Backend

- [x] Set up FastAPI
- [x] Organize backend files
- [x] Connect to Kystverket AIS
- [x] Connect to BarentsWatch AIS
- [x] Add authentication and token renewal
- [x] Support both AIS data providers
- [x] Clean and process vessel data
- [x] Store vessel data in memory
- [x] Add SQLite database
- [x] Create API endpoints
- [x] Filter vessels by geographic area
- [x] Connect to MET Norway
- [x] Add weather and ocean data
- [x] Improve data loading speed
- [x] Handle connection errors and reconnect automatically

## Phase 3 — Frontend

- [x] Set up Next.js and TypeScript
- [x] Create dashboard layout
- [x] Add interactive map with MapLibre
- [x] Connect frontend to backend
- [x] Display live vessel positions
- [x] Display vessel details
- [x] Add vessel search and filters
- [x] Display vessel statistics
- [x] Display AIS connection status
- [x] Add vessel density heatmap
- [x] Display weather and ocean conditions
- [x] Allow users to draw areas on the map
- [x] Save favorite areas
- [ ] Resize and move saved areas
- [x] Save areas in the browser
- [x] Improve map performance

## Phase 4 — Testing & Deployment

- [x] Test backend and database
- [x] Test weather and ocean data
- [x] Test BarentsWatch integration
- [x] Run TypeScript checks
- [x] Test production build
- [x] Set up environment variables
- [x] Configure CORS
- [x] Deploy backend to Render
- [x] Deploy frontend to Vercel
- [x] Confirm live vessel data in production
- [ ] Test all features on the live website
- [ ] Fix remaining ESLint issues
- [ ] Update README and documentation
- [ ] Add screenshots and live demo link

## Phase 5 — Design & User Experience

- [ ] Improve loading speed
- [ ] Improve loading indicators
- [ ] Improve map colors and readability
- [ ] Improve dashboard layout
- [ ] Improve sidebar navigation
- [ ] Make features easier to find and use
- [ ] Improve area creation and editing
- [ ] Improve mobile and tablet support
- [ ] Test the application with potential users
- [ ] Collect user feedback
- [ ] Fix resizing and moving of saved areas
- [ ] Improve area creation and editing

## Phase 6 — Area Monitoring & Alerts

- [ ] Display vessel statistics for saved areas
- [ ] Display weather and ocean conditions for saved areas
- [ ] Add extended weather forecasts
- [ ] Allow users to set wind and wave limits
- [ ] Detect vessels entering and leaving an area
- [ ] Add weather alerts
- [ ] Add vessel alerts
- [ ] Add notification panel
- [ ] Display official weather warnings
- [ ] Add Weather Windows for planning maritime activities
- [ ] Detect unusual vessel activity
- [ ] Allow users to draw custom-shaped areas
- [ ] Add wind and wave layers to the map

## Phase 7 — Future Development

- [ ] Add PostgreSQL and PostGIS
- [ ] Store historical vessel positions
- [ ] Display vessel routes and movement history
- [ ] Analyze historical maritime traffic
- [ ] Add historical heatmaps
- [ ] Add user accounts
- [ ] Save user preferences across devices
- [ ] Add email and push notifications
- [ ] Improve anomaly detection
- [ ] Add automated testing
- [ ] Add Docker
- [ ] Improve system monitoring
- [ ] Explore satellite data integration

## Milestones

| Milestone | Status |
| --- | --- |
| Project planning | Completed |
| Working backend | Completed |
| Live AIS data | Completed |
| Interactive map | Completed |
| Weather and ocean data | Completed |
| Saved areas | Implemented |
| Public MVP — December 13, 2026 | Completed |
| Design and usability improvements | Planned |
| Area monitoring and alerts | Planned |
| Historical data and advanced features | Planned |

## Current Limitations

- The backend runs on Render's free plan. Initial loading may be slow after periods of inactivity.
- SQLite data may be lost when the production server restarts.
- Saved areas are stored in the browser.
- Weather and ocean data are currently available for selected locations, not entire saved areas.
- Automatic alerts and historical vessel tracking are not yet available.
- More testing and design improvements are needed.

## Development Approach

Coastal Intelligence is being developed step by step.

The first version focuses on live vessel tracking, weather and ocean data, and interactive maps.

Future versions will focus on making the application faster, easier to use and more useful for maritime monitoring and planning.

The roadmap may change based on user feedback, technical challenges and new ideas.
