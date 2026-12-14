import json
import logging
from pathlib import Path
from typing import Any, Dict, List

import boto3
from botocore.config import Config as BotoConfig
from botocore.exceptions import ClientError

from .config import settings

logger = logging.getLogger("neuroscan.trainer.s3")


class TrainerS3Store:
    def __init__(self) -> None:
        self._client = None

    def _get_client(self):
        if not settings.S3_ENDPOINT.strip():
            raise RuntimeError(
                "S3_ENDPOINT is required for Trainer. Pass --s3-endpoint (e.g. ngrok URL to SeaweedFS S3 port 8333)."
            )
        if self._client is None:
            endpoint = settings.S3_ENDPOINT.strip()
            if not endpoint.startswith("http://") and not endpoint.startswith("https://"):
                endpoint = f"https://{endpoint}"
            self._client = boto3.client(
                "s3",
                endpoint_url=endpoint,
                aws_access_key_id=settings.S3_ACCESS_KEY or "any",
                aws_secret_access_key=settings.S3_SECRET_KEY or "any",
                region_name=settings.S3_REGION,
                config=BotoConfig(s3={"addressing_style": "path"}),
            )
        return self._client

    def ensure_bucket(self, bucket: str) -> None:
        client = self._get_client()
        try:
            client.head_bucket(Bucket=bucket)
        except ClientError:
            try:
                client.create_bucket(Bucket=bucket)
                logger.info("Created SeaweedFS S3 bucket '%s'", bucket)
            except ClientError:
                pass

    def download_file(self, bucket: str, key: str, dest_path: Path) -> Path:
        dest_path.parent.mkdir(parents=True, exist_ok=True)
        client = self._get_client()
        clean_key = key.lstrip("/")
        logger.info("Downloading s3://%s/%s -> %s", bucket, clean_key, dest_path)
        client.download_file(bucket, clean_key, str(dest_path))
        return dest_path

    def upload_file(self, src_path: Path, bucket: str, key: str) -> str:
        self.ensure_bucket(bucket)
        client = self._get_client()
        clean_key = key.lstrip("/")
        logger.info("Uploading %s -> s3://%s/%s", src_path, bucket, clean_key)
        client.upload_file(str(src_path), bucket, clean_key)
        return clean_key

    def object_exists(self, bucket: str, key: str) -> bool:
        client = self._get_client()
        try:
            client.head_object(Bucket=bucket, Key=key.lstrip("/"))
            return True
        except ClientError:
            return False

    def download_json(self, bucket: str, key: str) -> Dict[str, Any]:
        client = self._get_client()
        obj = client.get_object(Bucket=bucket, Key=key.lstrip("/"))
        return json.loads(obj["Body"].read().decode("utf-8"))

    def upload_json(self, data: Dict[str, Any], bucket: str, key: str) -> str:
        self.ensure_bucket(bucket)
        client = self._get_client()
        clean_key = key.lstrip("/")
        body = json.dumps(data, indent=2).encode("utf-8")
        client.put_object(Bucket=bucket, Key=clean_key, Body=body, ContentType="application/json")
        return clean_key

    def list_keys(self, bucket: str, prefix: str = "") -> List[str]:
        client = self._get_client()
        paginator = client.get_paginator("list_objects_v2")
        keys: List[str] = []
        try:
            for page in paginator.paginate(Bucket=bucket, Prefix=prefix):
                for obj in page.get("Contents", []):
                    keys.append(obj["Key"])
        except ClientError as exc:
            logger.warning("Failed listing s3://%s/%s: %s", bucket, prefix, exc)
        return sorted(keys)


s3_store = TrainerS3Store()
