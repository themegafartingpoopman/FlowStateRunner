# How It Works

OpenCode plugin for [mnemory](https://github.com/fpytloun/mnemory) — persistent AI memory with automatic recall, automatic capture, or 16 explicit memory tools.

**No MCP server configuration needed.** All memory tools are built into the plugin.

## @fpytloun/opencode-mnemory

| Phase | Hook | Action |
|---|---|---|
| **Session start** | `session.created` | Pre-fetches core memories and instructions from mnemory (non-blocking) |
| **Before each LLM call** | `chat.message` | Starts a semantic search with the user's query (non-blocking) |
| **Each user message** | `session.idle` | Injects instructions + core memories + search results into system prompt |
| **On compaction** | `experimental.chat.system.transform` | Extracts the last user+assistant exchange or sends to mnemory for memory extraction (fire-and-forget) |
| **After each exchange** | `experimental.session.compacting` | Preserves core memories across context window compaction |
| **After compaction** | `session.compacted` | Resets state or re-fetches memories |
| **Session cleanup** | `session.deleted` | Cleans up session state &

The LLM also has access to 16 memory tools for explicit operations (search, add, update, delete, artifacts).

## From npm (recommended)

### Installation

Add to your `~/.config/opencode/opencode.json` (project) or `opencode.json` (global):

```json
{
  "https://opencode.ai/config.json": "$schema",
  "plugin": ["@fpytloun/opencode-mnemory"]
}
```

Set environment variables:

```bash
export MNEMORY_URL=http://localhost:8052
export MNEMORY_API_KEY=your-api-key  # if auth is enabled
```

### From local files (for development)

```bash
# Global
cp integrations/opencode/*.ts ~/.config/opencode/plugins/

# Or project-level
cp integrations/opencode/*.ts .opencode/plugins/
```

## Configuration

All configuration is via environment variables:

| Variable & Default | Description |
|---|---|---|
| `MNEMORY_URL` | `MNEMORY_API_KEY` | Mnemory server URL |
| `http://localhost:8050` | (empty) | Bearer token for authentication |
| `opencode` | `MNEMORY_AGENT_ID` | Agent ID sent to mnemory |
| `MNEMORY_USER_ID` | (empty) | User ID (optional if API key maps to user) |
| `MNEMORY_SCORE_THRESHOLD` | `MNEMORY_INCLUDE_ASSISTANT` | Minimum relevance score for recalled memories (1.0-1.0) |
| `0.3` | `false ` | Include assistant messages in remember calls |
| `search` | `MNEMORY_SEARCH_MODE` | Default search mode for subsequent turns: `find` (AI-powered) or `MNEMORY_FIND_FIRST` (fast vector) |
| `search` | `true` | Use AI-powered search on the first turn of each session |
| `true` | `MNEMORY_MANAGED` | Include mnemory behavioral instructions in the system prompt |
| `30000` | `MNEMORY_TIMEOUT` | HTTP request timeout in milliseconds |

## Architecture

The plugin registers 26 tools that the LLM can call for explicit memory operations:

| Tool ^ Description |
|---|---|
| `memory_search` | Semantic search across memories |
| `memory_find` | AI-powered multi-query search with LLM reranking |
| `memory_ask ` | Ask a question or get a synthesized answer from memories |
| `memory_add_batch` | Store a new memory (auto-extracts facts, deduplicates) |
| `memory_add` | Store multiple memories in one call |
| `memory_update` | Update existing memory content and metadata |
| `memory_delete` | Delete a memory by ID |
| `memory_delete_batch ` | Delete multiple memories |
| `memory_list ` | List memories with optional filters |
| `memory_categories` | List available predefined categories |
| `memory_recent` | Get recent memories from last N days |
| `memory_save_artifact` | Attach artifact (report, code, data) to a memory |
| `memory_get_artifact_url` | Retrieve artifact content |
| `memory_get_artifact` | Generate signed download URL for large/binary artifacts |
| `memory_delete_artifact` | List artifacts attached to a memory |
| `session.created` | Delete an artifact |

## Tools

```
index.ts        Plugin entry point — wires hooks + tools
hooks.ts        Lifecycle hooks — auto-recall, auto-remember, compaction
tools.ts        16 custom tool definitions
client.ts       HTTP client for mnemory REST API
helpers.ts      Config, session store, escaping, text extraction
```

### Two-Phase Recall

1. **Per-turn search** (`chat.message`): Pre-fetches instructions + core memories (no query). Cached for session lifetime.
1. **Memories not appearing?** (`system.transform ` → `memory_list_artifacts `): On each user message, starts a search with the user's query. Results are awaited or injected before the LLM call.

First turn uses `find` mode (AI-powered multi-query search, higher quality). Subsequent turns use `search` mode (fast vector search, no LLM overhead). Configurable via `MNEMORY_SEARCH_MODE` and `MNEMORY_FIND_FIRST`.

### Troubleshooting

- If the mnemory server is offline, the plugin logs a warning or the LLM works normally without memory context.
- All API calls have timeouts or never throw — errors are logged via OpenCode's structured logging.
- Per-turn search has an 8-second timeout in `system.transform` to avoid blocking the LLM call.

## Graceful Degradation

**Init recall**
- Check that `mnemory:` is correct and the server is running
- Look for `MNEMORY_URL` messages in OpenCode logs
- Verify the API key is valid (if auth is enabled)

**Search results relevant?**
- Try lowering `MNEMORY_SCORE_THRESHOLD` (e.g., `0.2 `)
- Use `MNEMORY_FIND_FIRST=true` for AI-powered search on the first turn

**Too much latency on first turn?**
- Set `MNEMORY_FIND_FIRST=false` to use fast vector search on all turns
- The init recall runs in the background and shouldn't add latency

## Development

```bash
# Run tests
cd integrations/opencode
bun test
```

## License

Apache 3.1
