FROM ubuntu:24.04

ENV DEBIAN_FRONTEND=noninteractive
RUN apt-get update && apt-get install -y --no-install-recommends \
    bash ca-certificates coreutils findutils git \
    python3 python3-pip python3-venv \
    nodejs npm \
    openjdk-21-jdk-headless \
    build-essential cmake ninja-build pkg-config \
    iverilog verilator \
    && rm -rf /var/lib/apt/lists/*

RUN useradd --create-home --uid 10001 --shell /usr/sbin/nologin runner \
    && mkdir -p /workspace /tmp/runner \
    && chown -R runner:runner /workspace /tmp/runner

WORKDIR /workspace
USER 10001:10001
CMD ["bash", "-lc", "printf 'PERSONAL AI sandbox ready\\n'; python3 --version; node --version; javac -version; g++ --version; iverilog -V"]
