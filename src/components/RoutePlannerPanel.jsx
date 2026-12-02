import { useEffect, useMemo, useState } from "react";
import { PrimaryTextButton, SecondaryTextButton } from "./Buttons";
import LoadingIndicator from "./LoadingIndicator";

const defaultCountry = "Morocco";
const numeric = (value) => Number.isFinite(Number(value)) ? Number(value) : null;
const coordinateFor = (prospect) => {
  const latitude = numeric(prospect?.location?.lat ?? prospect?.latitude);
  const longitude = numeric(prospect?.location?.lng ?? prospect?.longitude);
  return latitude === null || longitude === null ? null : { latitude, longitude };
};
const countryFor = (prospect) => String(prospect.country || prospect.countryName || defaultCountry).trim() || defaultCountry;
const cityFor = (prospect) => String(prospect.city || prospect.city_name || "").trim();
const nameFor = (prospect) => String(prospect.title || prospect.business_name || prospect.name || "Unnamed prospect").trim();
const stageStatesFor = (prospect) => (Array.isArray(prospect.prospect_workflows) ? prospect.prospect_workflows[0] : prospect.prospect_workflows)?.stage_states || {};
const distanceKm = (from, to) => {
  const radians = (value) => (value * Math.PI) / 180;
  const earthRadiusKm = 6371;
  const latitudeDistance = radians(to.latitude - from.latitude);
  const longitudeDistance = radians(to.longitude - from.longitude);
  const a = Math.sin(latitudeDistance / 2) ** 2 + Math.cos(radians(from.latitude)) * Math.cos(radians(to.latitude)) * Math.sin(longitudeDistance / 2) ** 2;
  return earthRadiusKm * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
};
const mapsUrl = ({ latitude, longitude }) => `https://www.google.com/maps/search/?api=1&query=${latitude},${longitude}`;
const directionsUrl = (route) => {
  if (route.length < 2) return mapsUrl(route[0].coordinates);
  const waypointValues = route.slice(1, -1).map(({ coordinates }) => `${coordinates.latitude},${coordinates.longitude}`).join("|");
  const query = new URLSearchParams({
    api: "1",
    origin: `${route[0].coordinates.latitude},${route[0].coordinates.longitude}`,
    destination: `${route.at(-1).coordinates.latitude},${route.at(-1).coordinates.longitude}`,
    travelmode: "driving",
  });
  if (waypointValues) query.set("waypoints", waypointValues);
  return `https://www.google.com/maps/dir/?${query}`;
};
function createRoute(start, candidates, count) {
  const route = [{ prospect: start, coordinates: coordinateFor(start), distanceFromPrevious: 0 }];
  const remaining = candidates.filter((prospect) => prospect.id !== start.id);
  while (route.length < count && remaining.length) {
    const previous = route.at(-1).coordinates;
    let nextIndex = 0;
    let nextDistance = Infinity;
    remaining.forEach((prospect, index) => {
      const nextCoordinates = coordinateFor(prospect);
      const nextCandidateDistance = distanceKm(previous, nextCoordinates);
      if (nextCandidateDistance < nextDistance) {
        nextIndex = index;
        nextDistance = nextCandidateDistance;
      }
    });
    const [prospect] = remaining.splice(nextIndex, 1);
    route.push({ prospect, coordinates: coordinateFor(prospect), distanceFromPrevious: nextDistance });
  }
  return route;
}
export default function RoutePlannerPanel({ stages = [] }) {
  const [prospects, setProspects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [country, setCountry] = useState(defaultCountry);
  const [city, setCity] = useState("");
  const [stageId, setStageId] = useState("");
  const [firstProspectId, setFirstProspectId] = useState("");
  const [visitCount, setVisitCount] = useState(5);
  const [visitAll, setVisitAll] = useState(false);
  const [route, setRoute] = useState([]);

  useEffect(() => {
    let active = true;
    async function loadProspects() {
      try {
        const firstResponse = await fetch("/__directory-admin/places?page=1&pageSize=100", { headers: { Accept: "application/json" }, cache: "no-store" });
        const firstBody = await firstResponse.json();
        if (!firstResponse.ok) throw new Error(firstBody.error || "Could not load prospects.");
        const pages = Math.max(1, Math.ceil((firstBody.total || firstBody.places.length) / 100));
        const rest = await Promise.all(Array.from({ length: pages - 1 }, (_, index) => fetch(`/__directory-admin/places?page=${index + 2}&pageSize=100`, { headers: { Accept: "application/json" }, cache: "no-store" }).then(async (response) => {
          const body = await response.json();
          if (!response.ok) throw new Error(body.error || "Could not load prospects.");
          return body.places;
        })));
        if (active) setProspects([...firstBody.places, ...rest.flat()]);
      } catch (loadError) {
        if (active) setError(loadError.message || "Could not load prospects.");
      } finally {
        if (active) setLoading(false);
      }
    }
    loadProspects();
    return () => { active = false; };
  }, []);

  const countries = useMemo(() => [...new Set(prospects.map(countryFor))].sort((left, right) => left.localeCompare(right)), [prospects]);
  const cities = useMemo(() => [...new Set(prospects.filter((prospect) => countryFor(prospect) === country).map(cityFor).filter(Boolean))].sort((left, right) => left.localeCompare(right)), [prospects, country]);
  const eligibleProspects = useMemo(() => prospects.filter((prospect) => countryFor(prospect) === country && cityFor(prospect) === city && coordinateFor(prospect) && (!stageId || stageStatesFor(prospect)[stageId] === true)), [prospects, country, city, stageId]);
  const firstProspect = eligibleProspects.find((prospect) => prospect.id === firstProspectId);
  const selectedCount = visitAll ? eligibleProspects.length : visitCount;
  const totalDistance = route.reduce((total, stop) => total + stop.distanceFromPrevious, 0);

  useEffect(() => {
    setCity((current) => cities.includes(current) ? current : cities[0] || "");
  }, [cities]);
  useEffect(() => {
    setFirstProspectId((current) => eligibleProspects.some((prospect) => prospect.id === current) ? current : eligibleProspects[0]?.id || "");
    setVisitCount((current) => Math.min(Math.max(1, current), Math.max(1, eligibleProspects.length)));
    setRoute([]);
  }, [eligibleProspects]);
  if (loading) return <LoadingIndicator label="Loading route locations…" />;
  if (error) return <section className="workspace-panel route-planner"><span className="crm-kicker">ROUTE PLANNER</span><h1>Route Planner</h1><p className="route-planner-error">{error}</p></section>;

  return <section className="workspace-panel route-planner">
    <header className="route-planner-header"><div><span className="crm-kicker">FIELD VISITS</span><h1>Route Planner</h1><p>Choose where to start and how many prospects to visit. The route selects the closest next prospect using verified map coordinates.</p></div></header>
    <div className="route-planner-controls">
      <div className="route-filter-row">
      <label>Country<select value={country} onChange={(event) => setCountry(event.target.value)}>{countries.map((option) => <option key={option}>{option}</option>)}</select></label>
      <label>City<select value={city} onChange={(event) => setCity(event.target.value)} disabled={!cities.length}>{cities.map((option) => <option key={option}>{option}</option>)}</select></label>
      <label className="route-stage-field">Prospect stage<select value={stageId} onChange={(event) => setStageId(event.target.value)}><option value="">All stages</option>{stages.map((stage) => <option value={stage.id} key={stage.id}>{stage.name}</option>)}</select></label>
      </div>
      <div className="route-visit-row">
      <label className="route-prospect-field">First prospect to visit<select value={firstProspectId} onChange={(event) => setFirstProspectId(event.target.value)} disabled={!eligibleProspects.length}>{eligibleProspects.map((prospect) => <option value={prospect.id} key={prospect.id}>{nameFor(prospect)}</option>)}</select></label>
      <div className="route-count-field"><label>Total prospects to visit<input type="number" min="1" max={Math.max(1, eligibleProspects.length)} value={selectedCount} onChange={(event) => { setVisitAll(false); setVisitCount(Math.min(Math.max(1, Number(event.target.value) || 1), Math.max(1, eligibleProspects.length))); }} disabled={!eligibleProspects.length || visitAll} /></label></div>
      <label className="route-all-toggle"><input type="checkbox" checked={visitAll} onChange={(event) => setVisitAll(event.target.checked)} disabled={!eligibleProspects.length} />Visit every prospect in this city</label>
      </div>
      <div className="route-action-row"><PrimaryTextButton className="route-build-action" type="button" disabled={!firstProspect} onClick={() => setRoute(createRoute(firstProspect, eligibleProspects, selectedCount))}>Build route</PrimaryTextButton></div>
    </div>
    <p className="route-planner-status">{eligibleProspects.length ? `${eligibleProspects.length} prospects with usable coordinates in ${city}.` : "No prospects with usable coordinates match this location."}</p>
    {route.length > 0 && <section className="route-results" aria-live="polite"><header><div><span className="crm-kicker">OPTIMIZED VISIT ORDER</span><h2>{route.length} stops · {totalDistance.toFixed(1)} km straight-line estimate</h2></div><SecondaryTextButton href={directionsUrl(route.slice(0, 25))} target="_blank" rel="noreferrer">{route.length > 25 ? "Open first 25 stops in Maps" : "Open route in Maps"}</SecondaryTextButton></header><ol>{route.map((stop, index) => <li key={stop.prospect.id}><span>{index + 1}</span><div><strong>{nameFor(stop.prospect)}</strong><p>{stop.prospect.address || "Address not available"} · {cityFor(stop.prospect)}</p>{index > 0 && <small>{stop.distanceFromPrevious.toFixed(1)} km from the previous stop</small>}</div><a href={mapsUrl(stop.coordinates)} target="_blank" rel="noreferrer">Map</a></li>)}</ol><p className="route-planner-note">Distance is calculated between coordinates to prioritize nearby visits. Google Maps chooses the final road route and travel time.</p></section>}
  </section>;
}
