import os
from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    host: str = "127.0.0.1"
    port: int = 8001
    workers: int = 2
    log_level: str = "info"

    # OCR
    ocr_lang: str = "vi"
    ocr_use_gpu: bool = False
    ocr_use_angle_cls: bool = True
    ocr_det_model_dir: str = ""
    ocr_rec_model_dir: str = ""

    # Security: chỉ nhận từ localhost
    allowed_hosts: str = "127.0.0.1,localhost"

    class Config:
        env_file = ".env"
        env_file_encoding = "utf-8"


settings = Settings()
