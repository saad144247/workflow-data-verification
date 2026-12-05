from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    database_url: str = "postgresql://verifier:verifier_secret@localhost:5432/verification_db"
    node_service_url: str = "http://localhost:4000"
    app_name: str = "Workflow & Data Verification Engine"

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")


settings = Settings()