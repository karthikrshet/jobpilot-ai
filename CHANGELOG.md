# Changelog

## 0.1.0

The first release.

### Fixed before it

- The quick start named a file, `.env.example`, that did not exist.
- No AI feature worked, because the model had been switched off by Google. The default is now `gemini-3.8-flash`, and `GEMINI_MODEL` chooses another one.
- The assistant failed at the second message of every chat.
- After 20 messages, the assistant only remembered the oldest ones.
- No job came from Hacker News, because the wrong thread was read.
