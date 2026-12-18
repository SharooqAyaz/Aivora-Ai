import hashlib, io, json, os, re
from datetime import datetime

import httpx
import jwt
import psycopg
from psycopg.rows import dict_row
from dotenv import load_dotenv
from fastapi import Depends, FastAPI, File, Header, HTTPException, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from pypdf import PdfReader

load_dotenv()
app = FastAPI()

ALLOWED_ORIGINS = [o.strip() for o in
    os.environ.get("ALLOWED_ORIGINS", "http://localhost:3000,http://127.0.0.1:3000").split(",") if o.strip()]
app.add_middleware(CORSMiddleware, allow_origins=ALLOWED_ORIGINS, allow_methods=["*"], allow_headers=["*"])

URL = "https://api.groq.com/openai/v1/chat/completions"
MODELS = {"GPT-OSS 120B": "openai/gpt-oss-120b", "Llama 3.3 70B": "llama-3.3-70b-versatile"}

# Short-lived connection per call (this runs on Vercel serverless - no global
# long-lived connection). DATABASE_URL must point to a Neon Postgres database;
# we never fall back to SQLite.
SCHEMA = """
create table if not exists todos(
    id bigint generated always as identity primary key,
    text text, done int default 0, user_id text not null default 'local');
create index if not exists todos_user_id_idx on todos(user_id);

create table if not exists reminders(
    id bigint generated always as identity primary key,
    text text, due text, done int default 0, user_id text not null default 'local');
create index if not exists reminders_user_id_idx on reminders(user_id);

create table if not exists expenses(
    id bigint generated always as identity primary key,
    amount real, category text, note text, day text, user_id text not null default 'local');
create index if not exists expenses_user_id_idx on expenses(user_id);

create table if not exists memories(
    id bigint generated always as identity primary key,
    text text, user_id text not null default 'local');
create index if not exists memories_user_id_idx on memories(user_id);

create table if not exists chunks(
    id bigint generated always as identity primary key,
    doc text, text text, user_id text not null default 'local');
create index if not exists chunks_user_id_idx on chunks(user_id);

create table if not exists usage(
    user_id text not null default 'local',
    day text, kind text, count int default 0,
    unique(user_id, day, kind));

create table if not exists contact_messages(
    id bigint generated always as identity primary key,
    name text, email text, message text,
    created_at timestamptz not null default now(),
    ip_hash text);
"""

_schema_ready = False


def get_database_url():
    url = os.environ.get("DATABASE_URL")
    if not url:
        raise RuntimeError("DATABASE_URL is not set. Add a Neon Postgres connection string to backend/.env.")
    return url


def _ensure_schema(conn):
    global _schema_ready
    if _schema_ready:
        return
    conn.execute(SCHEMA)
    conn.commit()
    _schema_ready = True


def q(sql, args=()):
    with psycopg.connect(get_database_url(), row_factory=dict_row) as conn:
        _ensure_schema(conn)
        with conn.cursor() as cur:
            cur.execute(sql, args)
            conn.commit()
            return list(cur.fetchall()) if cur.description else []


def now():
    return datetime.now().strftime("%Y-%m-%d %H:%M")


# ---------- auth (Clerk) ----------
# Verifies the Clerk session JWT against Clerk's JWKS and returns the "sub"
# claim (Clerk user id). Every endpoint except GET /models depends on this,
# so a request without a valid, unexpired, correctly-issued token never
# reaches any data. Never log the token or its contents.
CLERK_FRONTEND_API_URL = os.environ.get("CLERK_FRONTEND_API_URL", "").rstrip("/")
_jwks_client = None


def _get_jwks_client():
    global _jwks_client
    if _jwks_client is None:
        if not CLERK_FRONTEND_API_URL:
            raise RuntimeError("CLERK_FRONTEND_API_URL is not set. Add it to backend/.env.")
        _jwks_client = jwt.PyJWKClient(f"{CLERK_FRONTEND_API_URL}/.well-known/jwks.json", cache_keys=True)
    return _jwks_client


def current_user(authorization: str = Header(default="")) -> str:
    if not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Missing bearer token")
    token = authorization[len("Bearer "):]
    try:
        signing_key = _get_jwks_client().get_signing_key_from_jwt(token)
        payload = jwt.decode(
            token, signing_key.key, algorithms=["RS256"], issuer=CLERK_FRONTEND_API_URL,
            options={"require": ["exp", "iss", "sub"]},
        )
    except Exception as e:
        # Log the failure reason (exception type/message only - PyJWT's messages
        # never include the token) so a 401 is diagnosable from the server log.
        print(f"auth failed: {type(e).__name__}: {e}", flush=True)
        raise HTTPException(status_code=401, detail="Invalid or expired session")
    return payload["sub"]


# in-memory cache for /brief (weather + news), 10 minutes per key
CACHE_TTL = 600
CACHE: dict = {}


def cache_get(key):
    hit = CACHE.get(key)
    if hit and datetime.now().timestamp() - hit[0] < CACHE_TTL:
        return hit[1]
    return None


def cache_set(key, data):
    CACHE[key] = (datetime.now().timestamp(), data)


# in-memory cache for travel searches (flights + hotels), 30 minutes per key
TRAVEL_CACHE_TTL = 1800
TRAVEL_CACHE: dict = {}

# per-user daily caps, persisted in the `usage` table so they survive cold starts
WEB_SEARCH_DAILY_CAP = 30
TRAVEL_DAILY_CAP = 5


def travel_cache_get(key):
    hit = TRAVEL_CACHE.get(key)
    if hit and datetime.now().timestamp() - hit[0] < TRAVEL_CACHE_TTL:
        return hit[1]
    return None


def travel_cache_set(key, data):
    TRAVEL_CACHE[key] = (datetime.now().timestamp(), data)


def _usage_cap_ok(user_id, kind, cap):
    """True and reserves a slot if the user is under their daily cap for `kind`, else False."""
    today = now()[:10]
    rows = q(
        "insert into usage(user_id, day, kind, count) values (%s,%s,%s,1) "
        "on conflict (user_id, day, kind) do update set count = usage.count + 1 "
        "returning count",
        (user_id, today, kind),
    )
    return rows[0]["count"] <= cap


def web_search_cap_ok(user_id):
    return _usage_cap_ok(user_id, "web_search", WEB_SEARCH_DAILY_CAP)


def travel_cap_ok(user_id):
    return _usage_cap_ok(user_id, "travel", TRAVEL_DAILY_CAP)


# in-memory per-IP rate limit for the public /contact form (abuse prevention,
# not security-critical - resets on cold start, which is fine for this purpose)
CONTACT_RATE_WINDOW = 3600
CONTACT_RATE_MAX = 5
_contact_hits: dict[str, list[float]] = {}

EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


def _client_ip(request: Request) -> str:
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.client.host if request.client else "unknown"


def _contact_rate_ok(ip: str) -> bool:
    cutoff = datetime.now().timestamp() - CONTACT_RATE_WINDOW
    hits = [t for t in _contact_hits.get(ip, []) if t > cutoff]
    hits.append(datetime.now().timestamp())
    _contact_hits[ip] = hits
    return len(hits) <= CONTACT_RATE_MAX


WEATHER_CODES = {
    0: "Clear sky", 1: "Mainly clear", 2: "Partly cloudy", 3: "Overcast",
    45: "Fog", 48: "Depositing rime fog",
    51: "Light drizzle", 53: "Drizzle", 55: "Dense drizzle",
    56: "Light freezing drizzle", 57: "Freezing drizzle",
    61: "Slight rain", 63: "Rain", 65: "Heavy rain",
    66: "Light freezing rain", 67: "Freezing rain",
    71: "Slight snow", 73: "Snow", 75: "Heavy snow", 77: "Snow grains",
    80: "Slight rain showers", 81: "Rain showers", 82: "Violent rain showers",
    85: "Slight snow showers", 86: "Heavy snow showers",
    95: "Thunderstorm", 96: "Thunderstorm with hail", 99: "Thunderstorm with heavy hail",
}


# ---------- tools ----------
# Every tool takes user_id as the last argument. It is always injected by the
# /chat endpoint from the verified session, never from the model's tool-call
# arguments, so a user can never read or modify another user's rows.
def add_todo(text, user_id):
    q("insert into todos(text,user_id) values(%s,%s)", (text, user_id))
    return "todo added"


def list_todos(user_id):
    return q("select id,text,done from todos where user_id=%s", (user_id,))


def complete_todo(id, user_id):
    q("update todos set done=1 where id=%s and user_id=%s", (id, user_id))
    return "todo completed"


def add_reminder(text, due, user_id):
    q("insert into reminders(text,due,user_id) values(%s,%s,%s)", (text, due, user_id))
    return f"reminder set for {due}"


def add_expense(amount, category, note="", user_id=None):
    q("insert into expenses(amount,category,note,day,user_id) values(%s,%s,%s,%s,%s)",
      (amount, category, note, now()[:10], user_id))
    return "expense saved"


def expense_summary(user_id):
    return q("select category, sum(amount) total from expenses "
             "where substr(day,1,7)=%s and user_id=%s group by category", (now()[:7], user_id))


def remember(fact, user_id):
    q("insert into memories(text,user_id) values(%s,%s)", (fact, user_id))
    return "remembered"


def search_pdf(query, user_id):
    words = set(re.findall(r"\w+", query.lower()))
    scored = []
    for c in q("select doc,text from chunks where user_id=%s", (user_id,)):
        score = len(words & set(re.findall(r"\w+", c["text"].lower())))
        if score:
            scored.append((score, c))
    scored.sort(key=lambda x: -x[0])
    return [{"doc": c["doc"], "text": c["text"]} for _, c in scored[:3]] or "nothing found"


def internet_lookup(query=None, user_id=None, **_ignored):
    if not query:
        return "error: query is required"
    key = os.environ.get("TAVILY_API_KEY")
    if not key:
        return "error: TAVILY_API_KEY not configured"
    if not web_search_cap_ok(user_id):
        return "error: daily web search limit reached"
    try:
        with httpx.Client(timeout=15) as c:
            r = c.post("https://api.tavily.com/search", json={
                "api_key": key, "query": query, "max_results": 5})
            r.raise_for_status()
            data = r.json()
    except Exception as e:
        return f"error: web search failed ({e})"
    results = [{"title": it.get("title", ""), "url": it.get("url", ""),
                "snippet": (it.get("content") or "")[:300]} for it in data.get("results", [])[:5]]
    out = {"results": results}
    if data.get("answer"):
        out["answer"] = data["answer"]
    return out


def fetch_weather(city):
    """Shared by the get_weather tool and /brief. Returns a dict, or an 'error: ...' string."""
    try:
        with httpx.Client(timeout=10) as c:
            geo = c.get("https://geocoding-api.open-meteo.com/v1/search",
                        params={"name": city, "count": 1}).json()
            hits = geo.get("results")
            if not hits:
                return f"error: could not find city '{city}'"
            lat, lon = hits[0]["latitude"], hits[0]["longitude"]
            fc = c.get("https://api.open-meteo.com/v1/forecast", params={
                "latitude": lat, "longitude": lon, "current_weather": "true",
                "daily": "weathercode,temperature_2m_max,temperature_2m_min",
                "forecast_days": 3, "timezone": "auto",
            }).json()
    except Exception as e:
        return f"error: weather lookup failed ({e})"
    cur = fc.get("current_weather", {})
    daily = fc.get("daily", {})
    forecast = [{
        "date": daily["time"][i],
        "min": daily["temperature_2m_min"][i],
        "max": daily["temperature_2m_max"][i],
        "condition": WEATHER_CODES.get(daily["weathercode"][i], "Unknown"),
    } for i in range(len(daily.get("time", [])))]
    return {
        "city": hits[0]["name"],
        "temperature": cur.get("temperature"),
        "condition": WEATHER_CODES.get(cur.get("weathercode"), "Unknown"),
        "forecast": forecast,
    }



def get_weather(city=None, user_id=None, **_ignored):
    if not city:
        return "error: city is required"
    return fetch_weather(city)


# ---------- travel (flights + hotels via SerpApi) ----------
SERPAPI_URL = "https://serpapi.com/search.json"


def _parse_date(s):
    try:
        return datetime.strptime(s, "%Y-%m-%d").date()
    except (ValueError, TypeError):
        return None


def _validate_date_range(start_s, end_s, start_name, end_name):
    start = _parse_date(start_s)
    if start is None:
        return f"error: {start_name} must be a valid date in YYYY-MM-DD format"
    if start < datetime.now().date():
        return f"error: {start_name} cannot be in the past"
    if end_s:
        end = _parse_date(end_s)
        if end is None:
            return f"error: {end_name} must be a valid date in YYYY-MM-DD format"
        if end <= start:
            return f"error: {end_name} must be after {start_name}"
    return None


def normalize_flights(data):
    link = data.get("search_metadata", {}).get("google_flights_url", "")
    groups = (data.get("best_flights") or []) + (data.get("other_flights") or [])
    out = []
    for g in groups[:10]:
        segs = g.get("flights") or []
        if not segs:
            continue
        airlines = []
        for seg in segs:
            a = seg.get("airline")
            if a and a not in airlines:
                airlines.append(a)
        dep = segs[0].get("departure_airport", {})
        arr = segs[-1].get("arrival_airport", {})
        out.append({
            "price": g.get("price"),
            "airline": ", ".join(airlines),
            "departure_airport": dep.get("name", ""),
            "departure_time": dep.get("time", ""),
            "arrival_airport": arr.get("name", ""),
            "arrival_time": arr.get("time", ""),
            "duration_minutes": g.get("total_duration"),
            "stops": len(segs) - 1,
            "layover_cities": [l.get("name", "") for l in (g.get("layovers") or [])],
            "link": link,
        })
    return out


def normalize_hotels(data):
    link_fallback = data.get("search_metadata", {}).get("google_hotels_url", "")
    out = []
    for p in (data.get("properties") or [])[:10]:
        rate = p.get("rate_per_night") or {}
        total = p.get("total_rate") or {}
        nearby = p.get("nearby_places") or []
        images = p.get("images") or []
        out.append({
            "name": p.get("name", ""),
            "price_per_night": rate.get("extracted_lowest"),
            "total_price": total.get("extracted_lowest"),
            "rating": p.get("overall_rating"),
            "star_class": p.get("extracted_hotel_class"),
            "area": p.get("address") or (nearby[0].get("name", "") if nearby else ""),
            "thumbnail": p.get("thumbnail") or (images[0].get("thumbnail", "") if images else ""),
            "link": p.get("link") or link_fallback,
        })
    return out


def summarize_flights(flights, currency):
    if not flights:
        return "No flights found for this search. Tell the user and suggest adjusting dates or cities."
    priced = [f for f in flights if f.get("price") is not None]
    if not priced:
        return f"Found {len(flights)} flights but prices were unavailable."
    top3 = sorted(priced, key=lambda f: f["price"])[:3]
    top3_txt = "; ".join(f"{f['airline']} {f['price']} {currency} ({f['stops']} stops)" for f in top3)
    prices = [f["price"] for f in priced]
    return (
        f"Found {len(flights)} flight options, prices in {currency}. "
        f"Cheapest: {min(prices)}. Most expensive: {max(prices)}. Top 3 by price: {top3_txt}. "
        "The full list is shown to the user as cards; do not repeat all options, just summarize "
        "and ask about budget."
    )


def summarize_hotels(hotels, currency):
    if not hotels:
        return "No hotels found for this search. Tell the user and suggest adjusting dates or city."
    priced = [h for h in hotels if h.get("price_per_night") is not None]
    if not priced:
        return f"Found {len(hotels)} hotels but prices were unavailable."
    top3 = sorted(priced, key=lambda h: h["price_per_night"])[:3]
    top3_txt = "; ".join(f"{h['name']} {h['price_per_night']} {currency}/night" for h in top3)
    prices = [h["price_per_night"] for h in priced]
    return (
        f"Found {len(hotels)} hotel options, prices in {currency} per night. "
        f"Cheapest: {min(prices)}. Most expensive: {max(prices)}. Top 3 by price: {top3_txt}. "
        "The full list is shown to the user as cards; do not repeat all options, just summarize "
        "and ask about budget."
    )


def find_flights(origin=None, destination=None, depart_date=None, return_date=None, adults=1,
                  currency=None, user_id=None, **_ignored):
    key = os.environ.get("SERPAPI_API_KEY")
    if not key:
        return "error: SERPAPI_API_KEY not configured"
    origin = (origin or "").strip().upper()
    destination = (destination or "").strip().upper()
    if not origin or not destination:
        return "error: origin and destination are required (IATA airport codes)"
    if not depart_date:
        return "error: depart_date is required (YYYY-MM-DD)"
    err = _validate_date_range(depart_date, return_date, "depart_date", "return_date")
    if err:
        return err
    currency = (currency or os.environ.get("DEFAULT_CURRENCY") or "USD").upper()
    try:
        adults = max(1, int(adults or 1))
    except (TypeError, ValueError):
        adults = 1
    cache_key = ("flights", origin, destination, depart_date, return_date or "", adults, currency)
    cached = travel_cache_get(cache_key)
    if cached is not None:
        return cached
    if not travel_cap_ok(user_id):
        return "error: daily travel search limit reached"
    params = {
        "engine": "google_flights", "departure_id": origin, "arrival_id": destination,
        "outbound_date": depart_date, "adults": adults, "currency": currency,
        "hl": "en", "api_key": key, "type": 1 if return_date else 2,
    }
    if return_date:
        params["return_date"] = return_date
    try:
        with httpx.Client(timeout=20) as c:
            data = c.get(SERPAPI_URL, params=params).json()
    except Exception:
        return "error: flight search failed, please try again"
    if data.get("error"):
        return "error: flight search failed, please try again"
    flights = normalize_flights(data)
    result = {"_travel_kind": "flights", "_travel_data": flights, "_travel_currency": currency,
              "summary": summarize_flights(flights, currency)}
    travel_cache_set(cache_key, result)
    return result


def find_hotels(city=None, check_in=None, check_out=None, adults=2, currency=None, user_id=None, **_ignored):
    key = os.environ.get("SERPAPI_API_KEY")
    if not key:
        return "error: SERPAPI_API_KEY not configured"
    city = (city or "").strip()
    if not city:
        return "error: city is required"
    if not check_in:
        return "error: check_in is required (YYYY-MM-DD)"
    if not check_out:
        return "error: check_out is required (YYYY-MM-DD)"
    err = _validate_date_range(check_in, check_out, "check_in", "check_out")
    if err:
        return err
    currency = (currency or os.environ.get("DEFAULT_CURRENCY") or "USD").upper()
    try:
        adults = max(1, int(adults or 2))
    except (TypeError, ValueError):
        adults = 2
    cache_key = ("hotels", city.lower(), check_in, check_out, adults, currency)
    cached = travel_cache_get(cache_key)
    if cached is not None:
        return cached
    if not travel_cap_ok(user_id):
        return "error: daily travel search limit reached"
    params = {
        "engine": "google_hotels", "q": city, "check_in_date": check_in, "check_out_date": check_out,
        "adults": adults, "currency": currency, "hl": "en", "api_key": key,
    }
    try:
        with httpx.Client(timeout=20) as c:
            data = c.get(SERPAPI_URL, params=params).json()
    except Exception:
        return "error: hotel search failed, please try again"
    if data.get("error"):
        return "error: hotel search failed, please try again"
    hotels = normalize_hotels(data)
    result = {"_travel_kind": "hotels", "_travel_data": hotels, "_travel_currency": currency,
              "summary": summarize_hotels(hotels, currency)}
    travel_cache_set(cache_key, result)
    return result


def tool(name, desc, props, req):
    return {"type": "function", "function": {"name": name, "description": desc,
            "parameters": {"type": "object", "properties": props, "required": req}}}


S, N, I = {"type": "string"}, {"type": "number"}, {"type": "integer"}
TOOLS = [
    tool("add_todo", "Add a todo task", {"text": S}, ["text"]),
    tool("list_todos", "List todo tasks", {}, []),
    tool("complete_todo", "Mark a todo done by id", {"id": I}, ["id"]),
    tool("add_reminder", "Set a reminder. due format: YYYY-MM-DD HH:MM", {"text": S, "due": S}, ["text", "due"]),
    tool("add_expense", "Record an expense", {"amount": N, "category": S, "note": S}, ["amount", "category"]),
    tool("expense_summary", "This month's spending by category", {}, []),
    tool("remember", "Save a lasting fact about the user", {"fact": S}, ["fact"]),
    tool("search_pdf", "Search the user's uploaded PDFs", {"query": S}, ["query"]),
    tool("internet_lookup", "Search the internet for current information (news, scores, prices, "
         "anything involving 'today' or 'latest'). You MUST pass a non-empty 'query' string with "
         "the full search words, for example 'Pakistan cricket news today'.", {"query": S}, ["query"]),
    tool("get_weather", "Get current weather and a 3-day forecast for a city. You MUST pass a "
         "non-empty 'city' string, for example 'Karachi'.", {"city": S}, ["city"]),
    tool("find_flights", "Search flights. origin and destination MUST be IATA airport codes (for "
         "example KHI, LHE, ISB, DXB, LHR, JFK); convert city names to codes yourself. Dates are "
         "YYYY-MM-DD. return_date is optional (omit for one-way). If the user did not give the "
         "cities or dates, ask them instead of guessing.",
         {"origin": S, "destination": S, "depart_date": S, "return_date": S, "adults": I, "currency": S},
         ["origin", "destination", "depart_date"]),
    tool("find_hotels", "Search hotels. city is a city or area name. check_in and check_out are "
         "YYYY-MM-DD dates. If the user did not give the city or dates, ask them instead of guessing.",
         {"city": S, "check_in": S, "check_out": S, "adults": I, "currency": S},
         ["city", "check_in", "check_out"]),
]
FUNCS = {f.__name__: f for f in [add_todo, list_todos, complete_todo, add_reminder,
                                 add_expense, expense_summary, remember, search_pdf,
                                 internet_lookup, get_weather, find_flights, find_hotels]}


# ---------- chat ----------
class Msg(BaseModel):
    role: str
    content: str


class ChatReq(BaseModel):
    model: str
    messages: list[Msg]
    language: str = "the same language the user writes in"


@app.get("/health")
def health():
    return {"status": "ok"}


@app.get("/models")
def models():
    return MODELS


class ContactReq(BaseModel):
    name: str
    email: str
    message: str


@app.post("/contact")
def contact(req: ContactReq, request: Request):
    name = req.name.strip()[:100]
    email = req.email.strip()[:254]
    message = req.message.strip()[:2000]
    if not name or not email or not message:
        raise HTTPException(status_code=400, detail="Name, email and message are all required.")
    if not EMAIL_RE.match(email):
        raise HTTPException(status_code=400, detail="Enter a valid email address.")

    ip = _client_ip(request)
    if not _contact_rate_ok(ip):
        raise HTTPException(status_code=429, detail="Too many messages sent. Please try again later.")
    ip_hash = hashlib.sha256(ip.encode()).hexdigest()

    q("insert into contact_messages(name,email,message,ip_hash) values(%s,%s,%s,%s)",
      (name, email, message, ip_hash))
    return {"ok": True}


@app.post("/chat")
async def chat(req: ChatReq, user_id: str = Depends(current_user)):
    key = os.environ.get("GROQ_API_KEY")
    if not key:
        return {"reply": "Error: GROQ_API_KEY not found in .env file."}
    mem = "; ".join(m["text"] for m in q("select text from memories where user_id=%s", (user_id,)))
    system = (
        f"You are a helpful personal assistant. Always reply in {req.language}. "
        f"Current local time: {datetime.now():%A %Y-%m-%d %H:%M}. "
        "Use tools for todos, reminders, expenses, saving lasting facts about the user, "
        "and searching uploaded PDFs. Convert relative times like 'tomorrow 5 PM' to an exact due time. "
        "Use internet_lookup for anything requiring current information (news, scores, prices, 'today', "
        "'latest', etc.) and get_weather for weather requests. When your reply relies on internet_lookup "
        "results, include the source URLs at the end of the reply. "
        "Use find_flights and find_hotels when the user asks about flights or hotels. Never claim to "
        "have booked anything or confirmed a reservation - this app only searches and shows options; "
        "the user decides and books on the partner site. Remind the user that prices change and "
        "booking happens on the partner site. If the user mentions a budget, say which options fit it. "
        "For flight and hotel questions always use find_flights/find_hotels instead of internet_lookup, "
        "and do not quote hotel or flight prices from internet_lookup results. "
        "When you include a link, write it as a plain URL or a normal markdown link. Never wrap URLs in "
        "【】 or any special brackets. Only include links that appeared in tool results; never "
        "invent URLs. "
        f"Known facts about the user: {mem or 'none'}."
    )
    msgs = [{"role": "system", "content": system}] + [m.model_dump() for m in req.messages]
    model_name = MODELS.get(req.model, req.model)
    other_model = next((v for v in MODELS.values() if v != model_name), model_name)
    headers = {"Authorization": f"Bearer {key}"}
    FRIENDLY_ERR = {"reply": "Sorry, I couldn't complete that just now. Please try again."}
    travel = {"flights": [], "hotels": [], "currency": None}

    def with_travel(resp):
        if travel["flights"] or travel["hotels"]:
            resp["travel"] = {"flights": travel["flights"], "hotels": travel["hotels"],
                               "currency": travel["currency"] or os.environ.get("DEFAULT_CURRENCY", "USD")}
        return resp

    def groq_error_code(r):
        try:
            return r.json().get("error", {}).get("code")
        except Exception:
            return None

    try:
        async with httpx.AsyncClient(timeout=25) as c:
            for _ in range(5):
                r = await c.post(URL, headers=headers, json={
                    "model": model_name, "messages": msgs, "tools": TOOLS})
                if r.status_code != 200:
                    print(f"Groq error {r.status_code} ({model_name}): {r.text}")
                    if r.status_code == 400 and groq_error_code(r) == "tool_use_failed" and other_model != model_name:
                        model_name = other_model
                        r = await c.post(URL, headers=headers, json={
                            "model": model_name, "messages": msgs, "tools": TOOLS})
                    if r.status_code != 200:
                        print(f"Groq error {r.status_code} ({model_name}): {r.text}")
                        return FRIENDLY_ERR
                m = r.json()["choices"][0]["message"]
                if not m.get("tool_calls"):
                    return with_travel({"reply": m.get("content") or ""})
                msgs.append({"role": "assistant", "content": m.get("content") or "",
                             "tool_calls": m["tool_calls"]})
                for t in m["tool_calls"]:
                    try:
                        args = json.loads(t["function"]["arguments"] or "{}")
                        args.pop("user_id", None)  # never let the model supply its own user_id
                        out = FUNCS[t["function"]["name"]](**args, user_id=user_id)
                    except Exception as e:
                        out = f"error: {e}"
                    if isinstance(out, dict) and out.get("_travel_kind"):
                        travel[out["_travel_kind"]] = out["_travel_data"]
                        travel["currency"] = out["_travel_currency"]
                        out = out["summary"]
                    msgs.append({"role": "tool", "tool_call_id": t["id"],
                                 "content": json.dumps(out, default=str)})
    except httpx.HTTPError as e:
        print(f"Groq request failed: {type(e).__name__}: {e}")
        return FRIENDLY_ERR
    return with_travel({"reply": "Something went wrong, please try again."})


# ---------- UI translation ----------
class TrReq(BaseModel):
    language: str
    strings: dict[str, str]


TR_CACHE: dict = {}


@app.post("/translate")
async def translate(req: TrReq, _user_id: str = Depends(current_user)):
    if req.language in TR_CACHE:
        return TR_CACHE[req.language]
    key = os.environ.get("GROQ_API_KEY", "")
    try:
        async with httpx.AsyncClient(timeout=25) as c:
            r = await c.post(URL, headers={"Authorization": f"Bearer {key}"}, json={
                "model": "llama-3.3-70b-versatile",
                "response_format": {"type": "json_object"},
                "messages": [
                    {"role": "system", "content": f"Translate the JSON values into {req.language}. "
                     "Keep the keys unchanged. Return only valid JSON."},
                    {"role": "user", "content": json.dumps(req.strings, ensure_ascii=False)},
                ],
            })
        out = json.loads(r.json()["choices"][0]["message"]["content"])
    except Exception:
        return req.strings
    TR_CACHE[req.language] = out
    return out


# ---------- panel data ----------
@app.get("/state")
def state(user_id: str = Depends(current_user)):
    return {
        "now": now(),
        "todos": q("select * from todos where user_id=%s order by done, id desc", (user_id,)),
        "reminders": q("select * from reminders where done=0 and user_id=%s order by due", (user_id,)),
        "expenses": q("select * from expenses where user_id=%s order by id desc limit 8", (user_id,)),
        "total": q("select coalesce(sum(amount),0) t from expenses where substr(day,1,7)=%s and user_id=%s",
                    (now()[:7], user_id))[0]["t"],
        "memories": q("select * from memories where user_id=%s order by id desc", (user_id,)),
        "docs": [d["doc"] for d in q("select distinct doc from chunks where user_id=%s", (user_id,))],
    }


@app.get("/brief")
def brief(city: str = "", language: str = "English", user_id: str = Depends(current_user)):
    weather = None
    if city:
        key = f"weather:{city.lower()}"
        weather = cache_get(key)
        if weather is None:
            w = fetch_weather(city)
            weather = w if isinstance(w, dict) else None
            cache_set(key, weather)

    news_key = f"news:{city.lower() if city else 'global'}"
    news = cache_get(news_key)
    if news is None:
        news = []
        tavily_key = os.environ.get("TAVILY_API_KEY")
        if tavily_key:
            try:
                q_news = f"today's top news near {city}" if city else "today's top news headlines"
                with httpx.Client(timeout=15) as c:
                    r = c.post("https://api.tavily.com/search", json={
                        "api_key": tavily_key, "query": q_news, "topic": "news", "max_results": 5})
                    r.raise_for_status()
                    data = r.json()
                news = [{"title": it.get("title", ""), "url": it.get("url", "")}
                        for it in data.get("results", [])[:5]]
            except Exception:
                news = []
        cache_set(news_key, news)

    today, month = now()[:10], now()[:7]
    today_total = q("select coalesce(sum(amount),0) t from expenses where day=%s and user_id=%s",
                     (today, user_id))[0]["t"]
    month_total = q("select coalesce(sum(amount),0) t from expenses where substr(day,1,7)=%s and user_id=%s",
                     (month, user_id))[0]["t"]
    return {
        "now": now(),
        "weather": weather,
        "todos": q("select id,text,done from todos where done=0 and user_id=%s order by id desc", (user_id,)),
        "reminders": q("select * from reminders where done=0 and user_id=%s order by due", (user_id,)),
        "expenses": {"today": today_total, "month": month_total},
        "news": news,
    }


@app.post("/todos/{id}/toggle")
def toggle(id: int, user_id: str = Depends(current_user)):
    q("update todos set done = 1 - done where id=%s and user_id=%s", (id, user_id))
    return {"ok": True}


@app.post("/reminders/{id}/done")
def reminder_done(id: int, user_id: str = Depends(current_user)):
    q("update reminders set done=1 where id=%s and user_id=%s", (id, user_id))
    return {"ok": True}


@app.delete("/memories/{id}")
def forget(id: int, user_id: str = Depends(current_user)):
    q("delete from memories where id=%s and user_id=%s", (id, user_id))
    return {"ok": True}


MAX_PDF_BYTES = 4 * 1024 * 1024  # stay under Vercel's serverless request body limit


@app.post("/upload")
async def upload(file: UploadFile = File(...), user_id: str = Depends(current_user)):
    data = await file.read()
    if len(data) > MAX_PDF_BYTES:
        raise HTTPException(status_code=413, detail="PDF is too large (max 4 MB).")
    try:
        reader = PdfReader(io.BytesIO(data))
        words = " ".join((p.extract_text() or "") for p in reader.pages).split()
    except Exception:
        raise HTTPException(status_code=400, detail="Could not read this PDF. Please try a different file.")
    for i in range(0, len(words), 200):
        q("insert into chunks(doc,text,user_id) values(%s,%s,%s)",
          (file.filename, " ".join(words[i:i + 200]), user_id))
    return {"ok": True, "words": len(words)}


# ---------- delete ----------
@app.delete("/todos/{id}")
def delete_todo(id: int, user_id: str = Depends(current_user)):
    q("delete from todos where id=%s and user_id=%s", (id, user_id))
    return {"ok": True}


@app.delete("/reminders/{id}")
def delete_reminder(id: int, user_id: str = Depends(current_user)):
    q("delete from reminders where id=%s and user_id=%s", (id, user_id))
    return {"ok": True}


@app.delete("/expenses/{id}")
def delete_expense(id: int, user_id: str = Depends(current_user)):
    q("delete from expenses where id=%s and user_id=%s", (id, user_id))
    return {"ok": True}
