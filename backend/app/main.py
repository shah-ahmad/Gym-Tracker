from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.database import engine, Base, SessionLocal
from app import models  # noqa: F401  (registers every table before create_all)
from app.routers import auth, users, exercises, workouts, gym, water, weight, goals
from app.seed import seed_exercises

Base.metadata.create_all(bind=engine)

# Fill the exercise library on first start (does nothing if already filled)
with SessionLocal() as db:
    seed_exercises(db)

app = FastAPI(title="Gym Tracker API")

# Allow the frontend to communicate with the backend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # In production, replace "*" with your frontend URL (e.g., "http://localhost:5173")
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(users.router)
app.include_router(exercises.router)
app.include_router(workouts.router)
app.include_router(gym.router)
app.include_router(water.router)
app.include_router(weight.router)
app.include_router(goals.router)


@app.get("/")
def health_check():
    return {"status": "ok"}