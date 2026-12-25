"""Ограничение частоты в памяти процесса (для одного worker uvicorn)."""
import threading
import time
from collections import deque


class SlidingWindowLimiter:
    def __init__(self, limit, window, clock=time.monotonic, max_keys=10_000):
        self.limit, self.window, self.clock, self.max_keys = limit, window, clock, max_keys
        self._hits, self._lock = {}, threading.Lock()

    def retry_after(self, key):
        """0, если запрос разрешён, иначе через сколько секунд повторить."""
        now = self.clock()
        with self._lock:
            if key not in self._hits and len(self._hits) >= self.max_keys:
                self._hits = {k: q for k, q in self._hits.items() if q[-1] > now - self.window}
                if len(self._hits) >= self.max_keys:
                    return int(self.window)
            queue = self._hits.setdefault(key, deque())
            while queue and queue[0] <= now - self.window:
                queue.popleft()
            if len(queue) >= self.limit:
                return int(queue[0] + self.window - now) + 1
            queue.append(now)
            return 0
