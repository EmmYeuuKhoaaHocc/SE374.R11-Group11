import argparse
import asyncio
import logging
import os

from src.config import settings
from src.mq_worker import RabbitMqTrainerConsumer

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)


def _apply_cli_args() -> None:
    parser = argparse.ArgumentParser(description="NeuroScan 3D U-Net Continual Trainer Worker")
    parser.add_argument("--rmq-host", default=None)
    parser.add_argument("--rmq-port", type=int, default=None)
    parser.add_argument("--rmq-user", default=None)
    parser.add_argument("--rmq-pass", default=None)
    parser.add_argument("--rmq-vhost", default=None)
    parser.add_argument("--rmq-exchange", default=None)
    parser.add_argument("--s3-endpoint", default=None)
    parser.add_argument("--s3-access-key", default=None)
    parser.add_argument("--s3-secret-key", default=None)
    parser.add_argument("--ft-epochs", type=int, default=None)
    parser.add_argument("--batch-size", type=int, default=None)
    parser.add_argument("--device", default=None)
    args, _ = parser.parse_known_args()

    mapping = {
        "RABBITMQ_HOST": args.rmq_host,
        "RABBITMQ_PORT": args.rmq_port,
        "RABBITMQ_USER": args.rmq_user,
        "RABBITMQ_PASS": args.rmq_pass,
        "RABBITMQ_VHOST": args.rmq_vhost,
        "RABBITMQ_EXCHANGE": args.rmq_exchange,
        "S3_ENDPOINT": args.s3_endpoint,
        "S3_ACCESS_KEY": args.s3_access_key,
        "S3_SECRET_KEY": args.s3_secret_key,
        "FT_EPOCHS": args.ft_epochs,
        "BATCH_SIZE": args.batch_size,
        "DEVICE": args.device,
    }
    for key, value in mapping.items():
        if value is not None:
            setattr(settings, key, value)
            os.environ[key] = str(value)


if __name__ == "__main__":
    _apply_cli_args()
    consumer = RabbitMqTrainerConsumer()
    try:
        asyncio.run(consumer.run_forever())
    except KeyboardInterrupt:
        pass
