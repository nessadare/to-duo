GEMINI_API_KEY = os.getenv(
    "GEMINI_API_KEY", "AQ.Ab8RN6LVdbwU9SlOmEl0IODxm2abNclgN4HMhBTnbzCKUTo_4g")
GEMINI_MODEL = "gemini-3.5-flash-lite"
TOP_N_CANDIDATES = 100          # widened from 35 — cheap CLIP filter, so be generous
GEMINI_MIN_INTERVAL = 4.5      # seconds between calls, stay under free-tier RPM
GEMINI_MAX_RETRIES = 4

OPENAI_API_KEY = os.getenv("OPENAI_API_KEY", "sk-xG5HGp6hW1qHl_Ow8vy9Ug")
os.environ["HF_TOKEN"] = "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"
