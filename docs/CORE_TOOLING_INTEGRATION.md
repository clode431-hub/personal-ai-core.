# Core tooling integration status

This document records the current boundary between reusable infrastructure and features that are actually wired into the request path.

## Implemented in this change set

- Strict arithmetic parser in `math-utils.ts`: bounded input, bounded parenthesis nesting, unary operators, full-input consumption, no dynamic JavaScript execution.
- Redis Cluster slot calculation in `redis-cluster.ts`: CRC16/XMODEM and Redis hash-tag semantics.
- Redis slot migration planning in `redis-migration.ts`: compares ownership per slot, validates node mapping and does not silently truncate the plan.
- Shared tool contracts in `tool-contracts.ts`.
- Permission-gated, input-validated, timeout-bounded tool registry in `tool-registry.ts`.
- Unit tests for the parser, Redis slot logic, migration planning, and tool registry. These suites are included in `npm test`.

## Important boundaries

- The tool registry is a reusable execution boundary. It is not yet the orchestrator's dispatcher, and no existing tool should be described as registered through it until an explicit adapter is added and tested.
- A timeout bounds how long the caller waits; it does not forcibly stop arbitrary JavaScript already running. Tools that can perform long-running work must accept and honor an AbortSignal or run in the existing isolated sandbox.
- Redis helpers calculate and validate plans only. They do not connect to Redis and do not execute migration commands. Production migration requires a real Redis client, ACL/TLS configuration, cluster-state inspection, bounded batches, retries, and rollback/recovery tests.
- `knowledge-base.ts` remains an in-memory prototype. It is not durable memory and must not be used as the authoritative store for user data.
- The bytecode/JIT modules remain experimental. The generated source is not executed by this registry and must not be treated as a secure sandbox.
- Serialization helpers must not be advertised as complete implementations of MessagePack, Protobuf, Avro, or FlatBuffers until interoperability tests against official implementations pass.

## Next integration work

1. Add adapters for selected existing tools and route them through the registry without bypassing `tool-policy.ts` or existing approval checks.
2. Persist knowledge in PostgreSQL with provenance, deduplication, versioning, retention, and retrieval tests; use Redis only as an optional cache.
3. Add a real Redis adapter with TLS/ACL, reconnect policy, bounded retries, health checks, and integration tests against a supported Redis version.
4. Implement sandbox cancellation and resource enforcement at the container/VM boundary; never rely on a JavaScript timeout as isolation.
5. Add standards-based interoperability fixtures and benchmarks for each serialization format.
6. Add end-to-end engineering-agent tests covering workspace changes, build, test, repair, and artifact verification.
7. Deploy only after Yandex Cloud GPU quota, driver/CUDA compatibility, secrets, backups, and restore tests are verified.

## Acceptance criteria

A feature is production-ready only when it is connected to the real request path, has unit and integration coverage, enforces permission and resource boundaries, emits observable diagnostics, and has evidence from a successful CI run. A generated plan or source file alone is not evidence of execution.
