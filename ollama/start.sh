#!/bin/sh
set -eu
ollama serve &
server_pid=$!
trap 'kill "$server_pid" 2>/dev/null || true' TERM INT EXIT
until ollama list >/dev/null 2>&1; do
    kill -0 "$server_pid"
    sleep 1
done
if ! ollama show llama3.2 >/dev/null 2>&1; then
    ollama pull llama3.2
fi
wait "$server_pid"
