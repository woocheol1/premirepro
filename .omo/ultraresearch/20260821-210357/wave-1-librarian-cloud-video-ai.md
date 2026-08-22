# Wave 1: Cloud video understanding

## Key findings

- OpenAI and Anthropic public APIs should be treated as sampled-frame providers, not assumed to accept general direct video.
- Gemini offers direct video understanding with timestamped queries but upload limits, sampling behavior, retention, and model pricing must be exposed.
- Azure AI Video Indexer offers the most editorially structured timeline output: transcript, OCR, faces, labels, scenes/shots/keyframes with time ranges.
- AWS Rekognition Video is structured detection through S3/asynchronous jobs, not conversational summarization.
- A provider-neutral timestamped segment schema and explicit upload/retention/deletion controls are required.

## Sources

- https://ai.google.dev/gemini-api/docs/video-understanding
- https://learn.microsoft.com/en-us/azure/azure-video-indexer/insights-overview
- https://docs.aws.amazon.com/rekognition/latest/dg/api-video.html
- https://platform.openai.com/docs/models/default-usage-policies-by-endpoint
- https://docs.anthropic.com/en/docs/build-with-claude/vision

## EXPAND

none - implementation-time limits/prices must be rechecked for the selected provider.

