"""
Database initialization & demonstration seed script.
Run from backend/:
    .venv/Scripts/python init_db.py
"""
from app.database import Base, SessionLocal, engine
from app.seed import seed_database


def main() -> None:
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_database(db)
        print("Database initialized and demonstration seed data verified.")
    finally:
        db.close()


if __name__ == "__main__":
    main()

