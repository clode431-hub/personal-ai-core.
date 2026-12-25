"""Полный checkpoint обучения: веса, AdamW, номер шага и состояние RNG."""
import json
import os
from dataclasses import asdict

import numpy as np

from app.ai.core.model import AdamW, Config, Model


def save_state(path, model, optimizer, step, rng, best_val, meta):
    state = {
        "format": 1, "config": asdict(model.cfg), "step": step, "adam_t": optimizer.t,
        "rng": rng.bit_generator.state, "best_val": best_val, "meta": meta,
    }
    arrays = {}
    for name, tensor in model.p.items():
        arrays[f"p:{name}"] = tensor.data
        arrays[f"m:{name}"] = optimizer.m[name]
        arrays[f"v:{name}"] = optimizer.v[name]
    tmp = f"{path}.tmp"
    with open(tmp, "wb") as f:
        np.savez(f, __state__=json.dumps(state), **arrays)
        f.flush()
        os.fsync(f.fileno())
    os.replace(tmp, path)


def load_state(path):
    with np.load(path, allow_pickle=False) as z:
        state = json.loads(str(z["__state__"]))
        if state.get("format") != 1:
            raise ValueError("Неизвестный формат checkpoint")
        model = Model(Config(**state["config"]))
        optimizer = AdamW(model.p)
        for name, tensor in model.p.items():
            for key, shape in ((f"{c}:{name}", tensor.data.shape) for c in "pmv"):
                if z[key].shape != shape:
                    raise ValueError(f"Неверная форма {key}")
            tensor.data = z[f"p:{name}"].copy()
            optimizer.m[name] = z[f"m:{name}"].copy()
            optimizer.v[name] = z[f"v:{name}"].copy()
    optimizer.t = state["adam_t"]
    rng = np.random.default_rng()
    rng.bit_generator.state = state["rng"]
    return model, optimizer, rng, state
