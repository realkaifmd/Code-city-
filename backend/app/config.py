import os
from dotenv import load_dotenv

load_dotenv()

GITHUB_TOKEN = os.getenv("GITHUB_TOKEN", "")
MAX_FILES = int(os.getenv("MAX_FILES", "600"))
MAX_FILE_BYTES = int(os.getenv("MAX_FILE_BYTES", "200000"))
CORS_ORIGINS = [o.strip() for o in os.getenv("CORS_ORIGINS", "http://localhost:5173").split(",")]
