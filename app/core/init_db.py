from app.core.database import engine, Base
from app.models import entities

Base.metadata.create_all(bind=engine)
print("PERSONAL AI DATABASE: TABLES CREATED")
