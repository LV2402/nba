import os
from pymongo import MongoClient
from dotenv import load_dotenv

load_dotenv(override=True)

client = MongoClient(os.getenv("MONGO_URI"))
db = client[os.getenv("DB_NAME")]

# Collections
interactions_collection = db["interactions"]
knowledge_collection = db["knowledge"]
actions_collection = db["actions"]
memory_collection = db["memory"]

def get_db():
    return db