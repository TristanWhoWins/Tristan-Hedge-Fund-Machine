"""BERT inference in NumPy for FinBERT weights (no PyTorch). score = P(positive) - P(negative)."""
import collections, hashlib, json, pickle, zipfile
import numpy as np
from tokenizers import BertWordPieceTokenizer

SHA256 = "f31c2036e91c9854bcc35141d16669dd07b9726adfe391d1011bff1de7ea4b32"  # the tested weights

def load_weights(path):
    z = zipfile.ZipFile(path); root = z.namelist()[0].split("/")[0]
    types = {"FloatStorage": np.float32, "LongStorage": np.int64}
    def rebuild(st, offset, size, stride, *_):
        key, dtype = st
        a = np.frombuffer(z.read(f"{root}/data/{key}"), dtype)
        return a[offset:offset + int(np.prod(size))].reshape(size)
    class U(pickle.Unpickler):  # only the names a plain state_dict needs; anything else is refused
        def find_class(self, mod, name):
            if name == "_rebuild_tensor_v2": return rebuild
            if name == "OrderedDict": return collections.OrderedDict
            if name in types: return types[name]
            raise pickle.UnpicklingError(f"ditolak: {mod}.{name}")
        def persistent_load(self, pid): return pid[2], pid[1]
    return U(z.open(f"{root}/data.pkl")).load()

def gelu(x):
    a = np.abs(x) * 0.70710678; t = 1 / (1 + 0.3275911 * a)
    erf = 1 - ((((1.0614054 * t - 1.4531520) * t + 1.4214137) * t - 0.28449674) * t + 0.25482959) * t * np.exp(-a * a)
    return 0.5 * x * (1 + np.copysign(erf, x))

def softmax(x):
    e = np.exp(x - x.max(-1, keepdims=True)); return e / e.sum(-1, keepdims=True)

class FinBert:
    def __init__(self, weights="model/pytorch_model.bin", vocab="model/vocab.txt", config="model/config.json"):
        self.w = load_weights(weights); self.labels = json.load(open(config))["id2label"]
        self.tok = BertWordPieceTokenizer(vocab, lowercase=True); self.tok.enable_truncation(128)

    def lin(self, x, name):
        return x @ self.w[name + ".weight"].T + self.w[name + ".bias"]

    def norm(self, x, name):
        m = x.mean(-1, keepdims=True); v = ((x - m) ** 2).mean(-1, keepdims=True)
        p = name + ".weight" if name + ".weight" in self.w else name + ".gamma"
        q = name + ".bias" if name + ".bias" in self.w else name + ".beta"
        return (x - m) / np.sqrt(v + 1e-12) * self.w[p] + self.w[q]

    def probs(self, texts):
        enc = self.tok.encode_batch(list(texts)); n = max(len(e.ids) for e in enc)
        ids = np.array([e.ids + [0] * (n - len(e.ids)) for e in enc])
        mask = np.where(ids == 0, -1e9, 0)[:, None, None, :].astype(np.float32)
        E = "bert.embeddings."; B = len(enc)
        x = self.w[E + "word_embeddings.weight"][ids] + self.w[E + "position_embeddings.weight"][:n] + self.w[E + "token_type_embeddings.weight"][0]
        x = self.norm(x, E + "LayerNorm")
        for i in range(12):
            L = f"bert.encoder.layer.{i}."
            q, k, v = (self.lin(x, L + "attention.self." + s).reshape(B, n, 12, 64).transpose(0, 2, 1, 3) for s in ("query", "key", "value"))
            a = softmax(q @ k.transpose(0, 1, 3, 2) / 8 + mask) @ v
            a = self.lin(a.transpose(0, 2, 1, 3).reshape(B, n, 768), L + "attention.output.dense")
            x = self.norm(x + a, L + "attention.output.LayerNorm")
            h = self.lin(gelu(self.lin(x, L + "intermediate.dense")), L + "output.dense")
            x = self.norm(x + h, L + "output.LayerNorm")
        return softmax(self.lin(np.tanh(self.lin(x[:, 0], "bert.pooler.dense")), "classifier"))

    def score(self, texts, batch=16):
        order = sorted(range(len(texts)), key=lambda i: len(texts[i])); out = [0.0] * len(texts)
        col = {v.lower(): int(k) for k, v in self.labels.items()}
        for a in range(0, len(order), batch):
            ids = order[a:a + batch]; p = self.probs([texts[i] for i in ids])
            for i, r in zip(ids, p): out[i] = float(r[col["positive"]] - r[col["negative"]])
        return out

def sha256(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for c in iter(lambda: f.read(1 << 20), b""): h.update(c)
    return h.hexdigest()
