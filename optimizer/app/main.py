from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from .solver import OptimizeRequest, optimize_cart

app = FastAPI(
    title="SmartCart Optimization Engine",
    description="Mathematical grocery cart optimization powered by Google OR-Tools CP-SAT.",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
def health():
    return {
        "status": "ok",
        "service": "smartcart-optimizer",
        "engine": "Google OR-Tools CP-SAT",
    }


@app.post("/optimize")
def optimize(payload: OptimizeRequest):
    return optimize_cart(payload)
