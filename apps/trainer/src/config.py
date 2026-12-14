from pathlib import Path
from typing import List
from pydantic_settings import BaseSettings


class TrainerSettings(BaseSettings):
    APP_NAME: str = "NeuroScan 3D UNet Continual Trainer"
    DEVICE: str = "cuda"
    WORK_DIR: str = str(Path(__file__).resolve().parent.parent / "cache")

    # Hyperparameters matching continual_opcm_wise_ft_calibration_local.ipynb
    SEED: int = 42
    PATCH_SIZE: tuple[int, int, int] = (128, 128, 128)
    BATCH_SIZE: int = 2
    SAMPLES_PER_VOLUME: int = 4
    FT_EPOCHS: int = 15
    FT_LR: float = 3e-5
    VAL_EVERY: int = 5
    USE_AMP: bool = True
    WISE_FT_LAMBDAS: List[float] = [0.1, 0.2, 0.3, 0.5, 1.0]
    MC_DROPOUT_PASSES: int = 20
    CALIB_BATCH_T: int = 2
    GATE_DICE_DROP_TOLERANCE: float = 0.005
    GATE_MIN_CV_COVERAGE: float = 0.88

    # RabbitMQ
    RABBITMQ_HOST: str = ""
    RABBITMQ_PORT: int = 5672
    RABBITMQ_USER: str = ""
    RABBITMQ_PASS: str = ""
    RABBITMQ_VHOST: str = "/"
    RABBITMQ_EXCHANGE: str = "neuroscan.inference"
    PREPROCESS_QUEUE: str = "neuroscan.preprocess.requests"
    PREPROCESS_ROUTING_KEY: str = "preprocess.request"
    TRAINING_QUEUE: str = "neuroscan.training.requests"
    TRAINING_ROUTING_KEY: str = "training.start"
    RABBITMQ_MAX_RETRIES: int = 2
    RABBITMQ_RETRY_DELAY_MS: int = 5000

    # SeaweedFS S3 endpoint (ngrok port 8333 in Colab)
    S3_ENDPOINT: str = ""
    S3_ACCESS_KEY: str = "any"
    S3_SECRET_KEY: str = "any"
    S3_REGION: str = "us-east-1"

    model_config = {
        "env_file": ".env",
        "env_file_encoding": "utf-8",
        "extra": "ignore",
    }


settings = TrainerSettings()
