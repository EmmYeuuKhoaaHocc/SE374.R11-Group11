import asyncio
import json
import logging
from pathlib import Path
from typing import Any, Dict, Optional

import aio_pika
from aio_pika import DeliveryMode, ExchangeType, Message
from aiormq.exceptions import ChannelPreconditionFailed

from .config import settings
from .preprocess import process_submission_nifti_job
from .s3_store import s3_store
from .training import run_continual_training_job

logger = logging.getLogger("neuroscan.trainer.mq")


class RabbitMqTrainerConsumer:
    """Async RabbitMQ consumer/publisher for Task 1 (.npy preprocess) & Task 2 (continual WiSE-FT training)."""

    def __init__(self) -> None:
        self._connection: Optional[aio_pika.abc.AbstractRobustConnection] = None
        self._channel: Optional[aio_pika.abc.AbstractChannel] = None
        self._pub_channel: Optional[aio_pika.abc.AbstractChannel] = None
        self._pub_exchange: Optional[aio_pika.abc.AbstractExchange] = None
        self._retry_exchange: Optional[aio_pika.abc.AbstractExchange] = None
        self._pub_lock = asyncio.Lock()
        self._stopping = False

    @property
    def retry_exchange_name(self) -> str:
        return f"{settings.RABBITMQ_EXCHANGE}.retry"

    @property
    def dlx_exchange_name(self) -> str:
        return f"{settings.RABBITMQ_EXCHANGE}.dlx"

    async def _declare_queue_safe(self, name: str, arguments: Optional[Dict[str, Any]] = None):
        assert self._channel is not None
        try:
            return await self._channel.declare_queue(name, durable=True, arguments=arguments)
        except ChannelPreconditionFailed:
            self._channel = await self._connection.channel()  # type: ignore[union-attr]
            await self._channel.set_qos(prefetch_count=1)
            existing = await self._channel.get_queue(name, ensure=False)
            await existing.delete(if_unused=False, if_empty=True)
            return await self._channel.declare_queue(name, durable=True, arguments=arguments)

    async def _setup_queue_with_retry_and_dlq(
        self,
        main_exchange,
        retry_exchange,
        dlx_exchange,
        queue_name: str,
        routing_key: str,
    ):
        dlq = await self._declare_queue_safe(f"{queue_name}.dlq")
        await dlq.bind(dlx_exchange, routing_key=routing_key)

        retry_q = await self._declare_queue_safe(
            f"{queue_name}.retry",
            arguments={
                "x-message-ttl": settings.RABBITMQ_RETRY_DELAY_MS,
                "x-dead-letter-exchange": settings.RABBITMQ_EXCHANGE,
                "x-dead-letter-routing-key": routing_key,
            },
        )
        await retry_q.bind(retry_exchange, routing_key=routing_key)

        q = await self._declare_queue_safe(
            queue_name,
            arguments={"x-dead-letter-exchange": self.dlx_exchange_name},
        )
        await q.bind(main_exchange, routing_key=routing_key)
        return q

    async def _publish_json(self, routing_key: str, payload: Dict[str, Any]) -> None:
        if self._connection is None or self._connection.is_closed:
            raise RuntimeError("RabbitMQ connection closed")
        async with self._pub_lock:
            if self._pub_channel is None or self._pub_channel.is_closed or self._pub_exchange is None:
                self._pub_channel = await self._connection.channel()
                self._pub_exchange = await self._pub_channel.declare_exchange(
                    settings.RABBITMQ_EXCHANGE, ExchangeType.TOPIC, durable=True
                )
            msg = Message(
                body=json.dumps(payload).encode("utf-8"),
                content_type="application/json",
                delivery_mode=DeliveryMode.PERSISTENT,
                headers={"x-retry-count": 0},
            )
            await self._pub_exchange.publish(msg, routing_key=routing_key)

    async def _handle_with_retry(self, message: aio_pika.abc.AbstractIncomingMessage, handler_fn, fail_routing_key: str, id_fields: Dict[str, str]) -> None:
        headers = dict(message.headers or {})
        try:
            retry_count = max(0, int(headers.get("x-retry-count", 0)))
        except (TypeError, ValueError):
            retry_count = 0

        try:
            await handler_fn(json.loads(message.body.decode("utf-8")))
            await message.ack()
        except json.JSONDecodeError:
            logger.exception("Malformed JSON message; sending straight to DLQ.")
            await message.nack(requeue=False)
        except Exception as exc:
            next_retry = retry_count + 1
            if next_retry <= settings.RABBITMQ_MAX_RETRIES:
                logger.warning("Trainer task failed (attempt %d/%d): %s; scheduling retry.", next_retry, settings.RABBITMQ_MAX_RETRIES, exc)
                async with self._pub_lock:
                    if self._retry_exchange is not None:
                        headers["x-retry-count"] = next_retry
                        headers["x-last-error"] = str(exc)[:500]
                        retry_msg = Message(
                            body=message.body,
                            content_type=message.content_type or "application/json",
                            delivery_mode=DeliveryMode.PERSISTENT,
                            headers=headers,
                        )
                        await self._retry_exchange.publish(retry_msg, routing_key=message.routing_key or "")
                await message.ack()
            else:
                logger.exception("Trainer task exhausted retries; dead-lettering to DLQ.")
                try:
                    raw = json.loads(message.body.decode("utf-8"))
                except Exception:
                    raw = {}
                fail_payload = {k: str(raw.get(v, "")) for k, v in id_fields.items()}
                fail_payload["error"] = str(exc)
                await self._publish_json(fail_routing_key, fail_payload)
                await message.nack(requeue=False)

    async def _on_preprocess_message(self, message: aio_pika.abc.AbstractIncomingMessage) -> None:
        work_dir = Path(settings.WORK_DIR)

        async def _run(payload: Dict[str, Any]) -> None:
            result = await asyncio.to_thread(process_submission_nifti_job, payload, s3_store, work_dir)
            await self._publish_json("preprocess.result.completed", result)

        await self._handle_with_retry(
            message,
            _run,
            "preprocess.result.failed",
            {"submission_id": "submission_id", "case_id": "case_id"},
        )

    async def _on_training_message(self, message: aio_pika.abc.AbstractIncomingMessage) -> None:
        work_dir = Path(settings.WORK_DIR)

        async def _run(payload: Dict[str, Any]) -> None:
            result = await asyncio.to_thread(run_continual_training_job, payload, s3_store, work_dir)
            await self._publish_json("training.result.completed", result)

        await self._handle_with_retry(
            message,
            _run,
            "training.result.failed",
            {"model_version_id": "model_version_id", "new_version": "new_version"},
        )

    async def run_forever(self) -> None:
        if not settings.RABBITMQ_HOST.strip():
            raise RuntimeError("RABBITMQ_HOST is required (--rmq-host).")
        if not settings.RABBITMQ_USER or not settings.RABBITMQ_PASS:
            raise RuntimeError("RABBITMQ_USER and RABBITMQ_PASS are required.")
        if not settings.S3_ENDPOINT.strip():
            raise RuntimeError("S3_ENDPOINT is required (--s3-endpoint).")

        while not self._stopping:
            try:
                logger.info(
                    "Connecting Trainer to RabbitMQ %s:%s (exchange=%s) and SeaweedFS S3 (%s)",
                    settings.RABBITMQ_HOST,
                    settings.RABBITMQ_PORT,
                    settings.RABBITMQ_EXCHANGE,
                    settings.S3_ENDPOINT,
                )
                self._connection = await aio_pika.connect_robust(
                    host=settings.RABBITMQ_HOST,
                    port=settings.RABBITMQ_PORT,
                    login=settings.RABBITMQ_USER,
                    password=settings.RABBITMQ_PASS,
                    virtualhost=settings.RABBITMQ_VHOST,
                    heartbeat=120,
                    timeout=20,
                )
                self._channel = await self._connection.channel()
                await self._channel.set_qos(prefetch_count=1)

                main_ex = await self._channel.declare_exchange(settings.RABBITMQ_EXCHANGE, ExchangeType.TOPIC, durable=True)
                retry_ex = await self._channel.declare_exchange(self.retry_exchange_name, ExchangeType.TOPIC, durable=True)
                dlx_ex = await self._channel.declare_exchange(self.dlx_exchange_name, ExchangeType.TOPIC, durable=True)

                self._pub_channel = await self._connection.channel()
                self._pub_exchange = await self._pub_channel.declare_exchange(settings.RABBITMQ_EXCHANGE, ExchangeType.TOPIC, durable=True)
                self._retry_exchange = await self._pub_channel.declare_exchange(self.retry_exchange_name, ExchangeType.TOPIC, durable=True)

                pre_q = await self._setup_queue_with_retry_and_dlq(
                    main_ex, retry_ex, dlx_ex, settings.PREPROCESS_QUEUE, settings.PREPROCESS_ROUTING_KEY
                )
                trn_q = await self._setup_queue_with_retry_and_dlq(
                    main_ex, retry_ex, dlx_ex, settings.TRAINING_QUEUE, settings.TRAINING_ROUTING_KEY
                )

                await pre_q.consume(self._on_preprocess_message)
                await trn_q.consume(self._on_training_message)

                logger.info(
                    "Trainer READY. Listening on '%s' (%s) and '%s' (%s)",
                    settings.PREPROCESS_QUEUE,
                    settings.PREPROCESS_ROUTING_KEY,
                    settings.TRAINING_QUEUE,
                    settings.TRAINING_ROUTING_KEY,
                )

                # Wait until connection closes or stop requested
                closed_fut: asyncio.Future = asyncio.get_running_loop().create_future()
                self._connection.close_callbacks.add(lambda *_: not closed_fut.done() and closed_fut.set_result(None))
                await closed_fut
            except asyncio.CancelledError:
                break
            except Exception as exc:
                logger.warning("Trainer connection error (%s); reconnecting in 5s...", exc)
                await asyncio.sleep(5)
