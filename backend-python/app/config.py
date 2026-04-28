import os
from dotenv import load_dotenv
from pydantic_settings import BaseSettings
from typing import Optional

load_dotenv()


class Settings(BaseSettings):
    FLASK_APP: str = "app.py"
    FLASK_ENV: str = "development"
    FLASK_DEBUG: bool = True
    
    PORT: int = 5001
    
    JWT_SECRET_KEY: str = os.getenv("JWT_SECRET_KEY", "default-secret-key-change-me")
    
    NODE_API_URL: str = os.getenv("NODE_API_URL", "http://localhost:3001/api")
    
    OPENAI_API_KEY: Optional[str] = os.getenv("OPENAI_API_KEY")
    OPENAI_MODEL: str = os.getenv("OPENAI_MODEL", "gpt-3.5-turbo")
    
    class Config:
        env_file = ".env"
        extra = "ignore"


settings = Settings()


def get_config():
    return {
        "SECRET_KEY": settings.JWT_SECRET_KEY,
        "JWT_SECRET_KEY": settings.JWT_SECRET_KEY,
        "JWT_ACCESS_TOKEN_EXPIRES": 3600,
    }
