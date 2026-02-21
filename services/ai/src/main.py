"""Genesis AI Service — FastAPI application entry point."""

import os

from fastapi import FastAPI, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from .config import get_settings

app = FastAPI(
    title="Genesis AI Service",
    description="AI-powered content creation backend for the Genesis platform.",
    version="0.1.0",
)

# ---------------------------------------------------------------------------
# CORS — allow all origins in dev, lock down in production
# ---------------------------------------------------------------------------
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # TODO: restrict to frontend origin in production
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ---------------------------------------------------------------------------
# API-key authentication middleware
# ---------------------------------------------------------------------------
_PUBLIC_PATHS = {"/health", "/docs", "/openapi.json", "/redoc"}


@app.middleware("http")
async def verify_api_key(request: Request, call_next) -> Response:  # type: ignore[no-untyped-def]
    """Reject requests that do not carry a valid X-API-Key header.

    Health-check and documentation endpoints are exempt.
    """
    if request.url.path in _PUBLIC_PATHS:
        return await call_next(request)

    settings = get_settings()
    expected_key = settings.ai_service_api_key

    # If no key is configured, allow all traffic (local dev convenience).
    if expected_key is None:
        return await call_next(request)

    incoming_key = request.headers.get("X-API-Key")
    if incoming_key != expected_key:
        return JSONResponse(status_code=401, content={"detail": "Invalid or missing API key"})

    return await call_next(request)


# ---------------------------------------------------------------------------
# Routers
# ---------------------------------------------------------------------------
from .routers.scripts import router as scripts_router
from .routers.research import router as research_router
from .routers.suggestions import router as suggestions_router
from .routers.briefs import router as briefs_router
from .routers.analytics import router as analytics_router

app.include_router(scripts_router)
app.include_router(research_router)
app.include_router(suggestions_router)
app.include_router(briefs_router)
app.include_router(analytics_router)


# ---------------------------------------------------------------------------
# Health check
# ---------------------------------------------------------------------------
@app.get("/health")
async def health_check() -> dict[str, str]:
    return {"status": "ok", "service": "genesis-ai"}


# ---------------------------------------------------------------------------
# Development entry point
# ---------------------------------------------------------------------------
if __name__ == "__main__":
    import uvicorn

    port = int(os.getenv("PORT", "8000"))
    uvicorn.run("src.main:app", host="0.0.0.0", port=port, reload=True)
