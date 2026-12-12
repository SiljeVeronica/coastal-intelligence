from fastapi import FastAPI

app = FastAPI(
    title="Coastal Intelligence API",
    description="Maritime data and geospatial intelligence",
    version="0.1.0"
)


@app.get("/")
def root():
    return {
        "name": "Coastal Intelligence API",
        "version": "0.1.0"
    }


@app.get("/health")
def health():
    return {"status": "ok"}
