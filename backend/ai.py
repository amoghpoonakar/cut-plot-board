import json
import logging
import re

from groq import Groq

from config import (
    GROQ_API_KEY,
    GROQ_MODEL,
    MAX_OUTPUT_TOKENS,
    TEMPERATURE,
    REASONING_EFFORT,
)
from backend.prompts import development_prompt, revision_prompt, exploration_prompt

logger = logging.getLogger(__name__)


class AIConfigurationError(Exception):
    pass


class AIProviderError(Exception):
    pass


class CutPlotBoardAI:
    def __init__(self):
        self.model_name = GROQ_MODEL
        self.client = Groq(api_key=GROQ_API_KEY) if GROQ_API_KEY else None

    @property
    def is_configured(self):
        return self.client is not None

    def _generate(self, prompt, json_mode=True):
        if not self.client:
            raise AIConfigurationError(
                "Groq API key not configured. Add GROQ_API_KEY to your .env file and restart cut-plot-board."
            )

        try:
            request_args = {
                "model": self.model_name,
                "messages": [
                    {
                        "role": "user",
                        "content": prompt,
                    }
                ],
                "max_completion_tokens": MAX_OUTPUT_TOKENS,
                "temperature": TEMPERATURE,
                "reasoning_effort": REASONING_EFFORT,
                "include_reasoning": False,
            }
            if json_mode:
                request_args["response_format"] = {"type": "json_object"}

            response = self.client.chat.completions.create(**request_args)
            choice = response.choices[0]
            text = (choice.message.content or "").strip()
            if not text:
                finish = getattr(choice, "finish_reason", None)
                raise AIProviderError(
                    "Groq returned an empty response. The output-token budget may have been used by reasoning. "
                    f"Finish reason: {finish or 'unknown'}. Try again or increase MAX_OUTPUT_TOKENS within your quota."
                )

            usage = {}
            meta = getattr(response, "usage", None)
            if meta:
                usage = {
                    "input_tokens": getattr(meta, "prompt_tokens", None),
                    "output_tokens": getattr(meta, "completion_tokens", None),
                    "total_tokens": getattr(meta, "total_tokens", None),
                }
            return text, usage

        except AIProviderError:
            raise
        except Exception as exc:
            # Full diagnostic goes to the local terminal; API keys are never logged here.
            logger.exception("Groq generation request failed")
            message = str(exc)
            low = message.lower()
            status = getattr(exc, "status_code", None)

            if status == 429 or any(term in low for term in ["429", "rate_limit", "rate limit", "tokens per minute", "requests per day"]):
                raise AIProviderError(
                    "Groq's free-tier rate or token limit may have been reached. Wait for the limit window to reset, "
                    "or try the smaller openai/gpt-oss-20b model. Check the Flask terminal for details."
                ) from exc
            if status in (401, 403) or any(term in low for term in ["api key", "unauthorized", "permission", "invalid_api_key", "401", "403"]):
                raise AIProviderError(
                    "Groq rejected the API key or access. Check GROQ_API_KEY in .env and confirm the key is active. "
                    "See the Flask terminal for details."
                ) from exc
            if status == 404 or "model_not_found" in low or "model not found" in low:
                raise AIProviderError(
                    f"Groq could not find model '{self.model_name}'. Check GROQ_MODEL in .env and the models available to your account."
                ) from exc
            if status == 400:
                raise AIProviderError(
                    "Groq rejected the request parameters or prompt. Check the Flask terminal for the exact diagnostic."
                ) from exc
            raise AIProviderError(
                "Groq could not complete the request. Check your connection and the Flask terminal for the provider diagnostic."
            ) from exc

    @staticmethod
    def _parse_json(raw):
        cleaned = re.sub(r"^```(?:json)?\s*|\s*```$", "", raw.strip(), flags=re.IGNORECASE)
        try:
            return json.loads(cleaned)
        except json.JSONDecodeError:
            start = cleaned.find("{")
            end = cleaned.rfind("}")
            if start >= 0 and end > start:
                try:
                    return json.loads(cleaned[start:end + 1])
                except json.JSONDecodeError:
                    pass
            raise AIProviderError(
                "The Groq response could not be read as structured story data. Please retry."
            )

    def develop_story(self, brief, creative_mode, extra_notes):
        prompt = development_prompt(brief, extra_notes, creative_mode)
        raw, usage = self._generate(prompt, json_mode=True)
        return self._parse_json(raw), usage

    def revise_story(self, brief, story, instruction, creative_mode):
        prompt = revision_prompt(brief, story, instruction, creative_mode)
        raw, usage = self._generate(prompt, json_mode=True)
        return self._parse_json(raw), usage

    def explore_story(self, brief, story, question, creative_mode):
        prompt = exploration_prompt(brief, story, question, creative_mode)
        raw, usage = self._generate(prompt, json_mode=True)
        return self._parse_json(raw), usage
