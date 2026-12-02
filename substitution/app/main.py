from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .copilot import CopilotRequest, build_copilot_plan
from .embeddings import embedder
from .engine import SubstitutionRequest, generate_substitutions

app = FastAPI(
    title="SmartCart AI Product Substitution Service",
    description="Modular semantic + attribute-based grocery substitution microservice.",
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
        "service": "smartcart-substitution",
        "embedding_model": embedder.active_model_label,
    }


@app.post("/substitute")
def substitute(payload: SubstitutionRequest):
    return generate_substitutions(payload)


@app.post("/copilot")
def copilot(payload: CopilotRequest):
    return build_copilot_plan(payload)
