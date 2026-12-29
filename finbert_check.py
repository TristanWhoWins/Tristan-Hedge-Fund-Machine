from finbert import FinBert
a, b = FinBert().score(["The company reported record profit and raised its guidance.",
                        "Operating loss widened and sales fell sharply."])
assert a > 0.5 and b < -0.5, f"FinBERT gagal uji: {a:.2f} {b:.2f}"
print(f"FinBERT lolos uji: {a:.2f} {b:.2f}")
